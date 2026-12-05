# RAG vs. Full-Context Evaluation Plan

## Purpose

Determine whether retrieval-augmented generation (RAG) improves this extension's job-fit assessment enough to justify its added complexity. A single career document may already fit comfortably in Claude's context window, so RAG should be evaluated rather than assumed to be better.

## Question and hypotheses

**Question:** For the same career profile and job posting, does retrieving relevant career evidence produce a more accurate, traceable, or cost-effective assessment than sending the full career document?

- **Full-context baseline:** Send the complete career document and job description to Claude.
- **RAG variant:** Split the career document into heading-aware chunks, retrieve relevant chunks for the job requirements, and send those chunks with the same job description to Claude.
- **Null hypothesis:** Full-context prompting is as good as or better than RAG for this profile.
- **RAG hypothesis:** Retrieved evidence improves traceability or assessment quality, and/or materially reduces input tokens without losing important evidence.

## Keep the comparison fair

For both variants, keep the following identical:

- Career document and job posting
- Claude model, prompt intent, output format, and token limits
- Assessment rubric and rating scale
- Number of runs per posting

Record the prompt version and model ID with every run. Do not compare answers generated with different models or materially different prompts.

## Small evaluation dataset

Start with 10–15 job postings that cover distinct requirements, such as:

- Engineering leadership and team management
- .NET or cloud engineering depth
- SaaS delivery and production ownership
- Healthcare, privacy, or other regulated environments
- Product collaboration and commercial responsibilities

For each posting:

1. List 3–8 important requirements from the job description.
2. Mark the career-document section or chunk that supports each requirement, if any.
3. Mark requirements for which the career document provides no evidence.

Keep evaluation fixtures synthetic or anonymized. Do not commit the user's master career document, API key, or private job-application data.

## RAG setup to evaluate

- Split the career document at Markdown headings before splitting long sections into roughly 300–500-token chunks.
- Preserve each chunk's heading path and stable ID for citations.
- Embed career chunks once when the document is uploaded.
- Retrieve up to three relevant chunks per important job requirement, deduplicate them, and retain similarity scores.
- Send the full job description plus retrieved chunks to Claude; ask it to distinguish "not evidenced in the document" from "does not have this experience."
- Capture the retrieved chunk IDs and headings with each result so the evidence can be inspected.

## Measures

### Retrieval quality

- **Recall@3:** Of the annotated relevant career chunks, what proportion appears in the top three retrieved chunks for each requirement?
- **Evidence coverage:** How many important job requirements have at least one relevant retrieved career chunk?

### Assessment quality

Score each answer against the same rubric, preferably without telling the reviewer which variant produced it:

- Evidence accuracy: claims are supported by the career document.
- Coverage: important alignments and gaps are not missed.
- Calibration: the overall fit level matches the evidence and uncertainty.
- Traceability: cited career sections make the assessment easy to verify.
- Unsupported claims: count claims that are not supported by the provided documents.

### Efficiency

Record input and output tokens, estimated API cost, and end-to-end response time for each run. Compare RAG against the full-context baseline; do not assume fewer tokens means better quality.

## Decision rule

Adopt RAG only if it preserves or improves assessment quality and offers a meaningful benefit, such as better traceability or lower token usage. Set numeric thresholds before evaluating—for example, a target Recall@3 of at least 0.8 and no increase in unsupported claims.

If full-context performs as well or better and stays within the model's context and cost limits, keep it as the simpler design. Document that result: knowing when **not** to use RAG is part of the engineering demonstration.

## Implementation sequence

1. Add chunking and metadata extraction for the uploaded Markdown document.
2. Add an embedding step and persist the index locally.
3. Add retrieval for job requirements and expose retrieved evidence in a debug view.
4. Run both variants on the evaluation dataset.
5. Record results, trade-offs, limitations, and the decision in the project documentation.
