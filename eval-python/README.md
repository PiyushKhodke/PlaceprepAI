# Python RAGAS Evaluation Module

This directory contains scripts to compute standard RAGAS evaluation metrics (Faithfulness, Answer Relevancy, Context Precision, and Context Recall) for the PlacePrep AI RAG pipeline.

## Prerequisites & Setup

1. **Python 3.10+** installed.
2. Create and activate a virtual environment:
   ```bash
   python -m venv venv
   # On Windows:
   venv\Scripts\activate
   # On Linux/macOS:
   source venv/bin/activate
   ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Configure LLM API key in `.env` (or environment):
   ```bash
   OPENAI_API_KEY=your_key_here
   # or
   GROQ_API_KEY=your_key_here
   ```

## Usage

1. First, generate the benchmark results from the Node.js backend:
   ```bash
   cd ../Backend
   npm run eval
   ```
2. Run the RAGAS evaluation script:
   ```bash
   cd ../eval-python
   python ragas_eval.py
   ```
3. The script will automatically pick the latest benchmark JSON from `../Backend/eval-results/`, compute RAGAS scores, print the evaluation summary table, and export `ragas_results.csv`.
