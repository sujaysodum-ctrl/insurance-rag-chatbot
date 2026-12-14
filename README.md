# Insurance policy search

Ask a question about a fictional policy in a React chat interface. The Express API embeds the question using Gemini, retrieves up to three policy records through MongoDB Atlas Vector Search and includes their text in the prompt to Gemini.

Try “What is the premium and coverage for DEMO-1?” The sample record lists a ₹5,000 premium and ₹300,000 in coverage.

## Local setup

Use Node.js 22.12+ and npm. You need a Gemini API key and a MongoDB Atlas database with Vector Search. Use only fictional records. The demo sends record text to Gemini and has no user authentication or policy-level access controls.

1. In `backend`, run `npm ci`. Copy `.env.example` to `.env`, set the MongoDB connection URI, API key and an available Gemini text generation model ID. Keep this file local.
2. Run `node seed/seed.js` once against an empty demo collection. Running it again inserts duplicates.
3. In Atlas, create a Vector Search index named `insurance_vector_index` on `rag.insurance_embeddings` using the following definition. Wait until the index is ready.

```json
{"fields":[{"type":"vector","path":"embedding","numDimensions":768,"similarity":"cosine"}]}
```

4. Start the API with `node index.js` on port 8080. In a second terminal, open `rag-chat` and run `npm ci` followed by `npm run dev`. Open the local URL Vite prints.
5. Ask the sample question and compare the response to `backend/seed/insurance_data.json`. The retriever returns nearest matches even for unrelated questions, so verify responses against the records.

## Credits

The supplied backend package lists Shaikh Imran as author and ISC as its license. This version uses Gemini for embedding and generation and includes fictional demonstration data.
