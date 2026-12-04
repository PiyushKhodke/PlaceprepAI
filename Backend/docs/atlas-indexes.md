# Atlas Indexes — PlacePrep AI

This file contains the exact JSON definitions for MongoDB Atlas Search and Vector Search indexes on the `chunks` collection.

> **Collection name**: `chunks`  
> **Database**: whatever your `MONGO_URI` points to (default: `placeprep-ai`)

---

## 1. Vector Search Index — `chunks_vector_index`

Used by `$vectorSearch` aggregation for semantic similarity retrieval.

### Index Definition JSON

```json
{
  "name": "chunks_vector_index",
  "type": "vectorSearch",
  "fields": [
    {
      "type": "vector",
      "path": "embedding",
      "numDimensions": 384,
      "similarity": "cosine"
    },
    {
      "type": "filter",
      "path": "metadata.company"
    },
    {
      "type": "filter",
      "path": "metadata.role"
    },
    {
      "type": "filter",
      "path": "metadata.topic"
    },
    {
      "type": "filter",
      "path": "metadata.sourceType"
    },
    {
      "type": "filter",
      "path": "metadata.year"
    },
    {
      "type": "filter",
      "path": "flagged"
    }
  ]
}
```

### How to Create (Atlas UI)

1. Go to your Atlas cluster → **Search** tab → **Create Search Index**.
2. Choose **Atlas Vector Search** → **JSON Editor**.
3. Select database and collection (`chunks`).
4. Paste the JSON above and click **Create Search Index**.
5. Wait for status to show **Active** (usually 1–2 minutes).

### How to Create (Atlas CLI / mongocli)

```bash
atlas clusters search indexes create \
  --clusterName <YOUR_CLUSTER_NAME> \
  --file atlas-vector-index.json
```

Where `atlas-vector-index.json` is the JSON above.

---

## 2. Atlas Search Index — `chunks_text_index`

Used by `$search` aggregation for BM25 full-text keyword retrieval.

### Index Definition JSON

```json
{
  "name": "chunks_text_index",
  "mappings": {
    "dynamic": false,
    "fields": {
      "text": {
        "type": "string",
        "analyzer": "lucene.english"
      },
      "metadata": {
        "type": "document",
        "fields": {
          "company": {
            "type": "string",
            "analyzer": "lucene.keyword"
          },
          "role": {
            "type": "string",
            "analyzer": "lucene.standard"
          },
          "topic": {
            "type": "string",
            "analyzer": "lucene.standard"
          },
          "sourceType": {
            "type": "string",
            "analyzer": "lucene.keyword"
          },
          "year": {
            "type": "number"
          },
          "title": {
            "type": "string",
            "analyzer": "lucene.standard"
          }
        }
      }
    }
  }
}
```

### How to Create (Atlas UI)

1. Go to **Search** tab → **Create Search Index**.
2. Choose **Atlas Search** → **JSON Editor**.
3. Select the `chunks` collection.
4. Paste the JSON above and click **Create**.

---

## 3. Notes

| Setting | Value | Rationale |
|---|---|---|
| `numDimensions` | 384 | `Xenova/all-MiniLM-L6-v2` output dimension |
| `similarity` | `cosine` | Embeddings are L2-normalised; cosine = dot product |
| `numCandidates` | `k * 10` | Set in query, not index; higher = more accurate, slower |
| `analyzer` | `lucene.english` | Stems words (running → run) for better recall |
| Filter fields | company, role, topic, sourceType, year, flagged | Used in `$vectorSearch` `filter` clause to pre-filter candidates |

## 4. Local Development (VECTOR_BACKEND=memory)

When `VECTOR_BACKEND=memory` (the default), both searches use in-process implementations:

- **Vector search**: loads all chunks with embeddings, computes cosine similarity (dot product of normalised vectors).  
- **Keyword search**: uses MongoDB's built-in `$text` index (created automatically by Mongoose on `text` field) with BM25-style re-ranking.

No Atlas cluster needed for local dev. Switch to `VECTOR_BACKEND=atlas` in production.
