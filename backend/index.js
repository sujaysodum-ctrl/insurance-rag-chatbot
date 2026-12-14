import express from "express";
import dotenv from "dotenv";
import { GoogleGenerativeAI } from "@google/generative-ai";
import cors from 'cors';
import { getCollection } from "./db.js";

dotenv.config();

const app = express();
app.use(express.json());
app.use(cors())

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

function buildAggragationPipeline(queryEmbedding) {
    return [
        {
            $vectorSearch: {
                queryVector: queryEmbedding,
                path: "embedding",
                numCandidates: 150,
                limit: 3,
                index: "insurance_vector_index",
            },
        },
        {
            $project: {
                text: 1,
                score: { $meta: "vectorSearchScore" },
            },
        },
    ]
}

async function getEmbeddings(query) {
    const model = genAI.getGenerativeModel({ model: "gemini-embedding-001" });
    const result = await model.embedContent({
        content: { role: "user", parts: [{ text: query }] },
        outputDimensionality: 768,
    });
    const values = result.embedding.values || [];
    console.log(`🔎 Query embedding length: ${values.length}`);
    return values;
}

async function getAnswerFromLLM(query, context) {
    const model = genAI.getGenerativeModel({ model: process.env.GEMINI_CHAT_MODEL });
    const prompt = `You are a helpful assistant that answers questions based only on the provided context.\n\nContext:\n${context}\n\nQuestion: ${query}`;
    const result = await model.generateContent(prompt);
    return result.response.text();
}

// ✅ Ask endpoint - complete RAG pipeline
app.post("/ask", async (req, res) => {
    const { query } = req.body;
    if (!query) return res.status(400).json({ error: "Query is required" });

    try {
        // 1️⃣ Generate query embedding
        const queryEmbedding = await getEmbeddings(query);
        // 2️⃣ Search most relevant chunks from MongoDB
        const collection = await getCollection('insurance_embeddings');
        const pipeline = buildAggragationPipeline(queryEmbedding);
        // R - Retrieval Part
        const results = await collection.aggregate(pipeline).toArray();
        if (results.length === 0) {
            return res.json({ answer: "No relevant information found." });
        }
        // Combine top results into context
        const context = results.map((r) => r.text).join("\n\n");
        // 3️⃣ Send to Gemini to generate final answer
        const answer = await getAnswerFromLLM(query, context);
        res.json({ answer });
    } catch (error) {
        console.error("❌ Error:", error);
        res.status(500).json({ error: error.message });
    }
});

// ✅ Start server
const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`🚀 RAG server running on port ${PORT}`));