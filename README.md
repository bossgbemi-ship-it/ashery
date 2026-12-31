# Ashery

Open a PDF, Markdown or text file and ask it questions, with the language model running inside your browser instead of on a server.

**[Open the live demo](https://ashery-mbj.netlify.app)** (no account or API key needed)

![Ashery answering a question about a sample brief, with the matching section highlighted](docs/screenshot.png)

## How it works

```mermaid
flowchart LR
  subgraph Browser
    UI[Interface] -- file, question --> W
    subgraph W[Web Worker]
      P[Read PDF or text] --> C[Split into passages<br/>500 characters, 80 overlap]
      C --> E[MiniLM embeddings<br/>WebGPU, or WASM]
      E --> S[Cosine search, top 4]
      S --> H[Pick the closest<br/>sentence in each]
    end
    H -- passages and citations --> UI
  end
  HF[(Hugging Face<br/>public model files)] -- first visit only --> E
  UI -. optional, off by default:<br/>4 passages + your key .-> LLM[OpenAI, Anthropic<br/>or Gemini]
```

## Engineering highlights

- **The privacy claim is enforced, not promised.** The Content Security Policy in `netlify.toml` lists every host the page may contact. Your file is posted to a Web Worker and is never part of a network request.
- **The page never freezes.** Parsing, chunking, embedding and search all run in `rag.worker.ts`. pdf.js runs in that same worker.
- **WebGPU first, WASM when needed.** The app looks for a real GPU, picks 16 bit weights if the hardware supports them, and falls back to an 8 bit WASM model if anything fails. The header shows which one is active.
- **Citations you can trust.** Passages never cross a page or section, so each has exactly one source. The underlined sentence is chosen by meaning, not by shared keywords.
- **You can see the whole search.** The bar strip shows how closely every passage matched, from the start of the document to the end. If nothing is close, the app says so.
- **Written answers are opt in.** Turning them on sends four passages to the provider you choose, and the header changes to say so. The key lives in `sessionStorage`.

Scanned PDFs have no text to read, so they need OCR first. The model is English only.

## Run it locally

```bash
git clone https://github.com/bossgbemi-ship-it/ashery.git && cd ashery
npm install
npm run dev
```

`npm test` covers chunking, citations and vector maths. `npm run build` typechecks and builds.

Made by Joseph ♥
