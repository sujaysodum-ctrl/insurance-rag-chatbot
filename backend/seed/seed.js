import fs from "fs";
import dotenv from "dotenv";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { closeConn, getCollection } from "../db.js";

dotenv.config();

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

function flattenInsuranceRecord(record) {
    const {
        policyNumber,
        name,
        age,
        insuranceType,
        plan,
        premium,
        coverage,
        startDate,
        endDate,
        claims = [],
    } = record;

    const claimText =
        claims.length > 0
            ? claims
                .map(
                    (c, i) =>
                        `Claim ${i + 1}: ID ${c.claimId}, Date ${c.date}, Amount ₹${c.amount}, Reason: ${c.reason}, Status: ${c.status}`
                )
                .join("; ")
            : "No claim history";

    return `
        Policy Number: ${policyNumber}.
        Customer Name: ${name}, Age: ${age}.
        Insurance Type: ${insuranceType}.
        Plan: ${plan}.
        Premium: ₹${premium}, Coverage: ₹${coverage}.
        Policy Period: ${startDate} to ${endDate}.
        Claims: ${claimText}.
  `;
}

async function generateAndStoreEmbeddings() {
    try {
        const fileData = fs.readFileSync("./seed/insurance_data.json", "utf-8");
        const insuranceArray = JSON.parse(fileData);
        console.log(`📄 Loaded ${insuranceArray.length} insurance records`);

        // Use embedding-001
        const model = genAI.getGenerativeModel({ model: "gemini-embedding-001" });
        const documents = [];

        for (const record of insuranceArray) {
            const textChunk = flattenInsuranceRecord(record);

            const result = await model.embedContent({ content: { role: "user", parts: [{ text: textChunk }] }, outputDimensionality: 768, });
            const embedding = result.embedding.values;

            documents.push({
                text: textChunk.trim(),
                embedding,
                policyNumber: record.policyNumber,
                customerName: record.name,
                insuranceType: record.insuranceType,
            });

            console.log(`✅ Generated embedding for ${record.name}`);
        }

        const collection = await getCollection("insurance_embeddings");

        if (documents.length > 0) {
            await collection.insertMany(documents);
            console.log(`🎯 Inserted ${documents.length} embeddings into MongoDB.`);
        }
    } catch (error) {
        process.exitCode = 1;
        console.error("❌ Error:", error);
    } finally {
        await closeConn().catch(() => {});
        
    }
}

generateAndStoreEmbeddings();