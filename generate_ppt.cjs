const PptxGenJS = require("pptxgenjs");

let pptx = new PptxGenJS();
pptx.layout = 'LAYOUT_16x9';

// Theme Colors
const COLOR_PRIMARY = "0F4C81";
const COLOR_SECONDARY = "F2A900";
const COLOR_TEXT = "333333";
const COLOR_BG = "F8F9FA";

// Helper to create title slide
function addTitleSlide(title, subtitle, tags) {
    let slide = pptx.addSlide();
    slide.background = { color: COLOR_PRIMARY };
    slide.addText(title, { x: 1, y: 2, w: 8, h: 1.5, fontSize: 44, bold: true, color: "FFFFFF", align: "center" });
    if (subtitle) {
        slide.addText(subtitle, { x: 1, y: 3.5, w: 8, h: 1, fontSize: 24, color: "FFFFFF", align: "center" });
    }
    if (tags) {
        slide.addText(tags, { x: 1, y: 4.5, w: 8, h: 1, fontSize: 18, color: COLOR_SECONDARY, align: "center" });
    }
}

// Helper to create standard slide
function addSlide(title, contentArray) {
    let slide = pptx.addSlide();
    slide.background = { color: COLOR_BG };
    
    // Title
    slide.addText(title, { x: 0.5, y: 0.3, w: 9, h: 0.8, fontSize: 32, bold: true, color: COLOR_PRIMARY });
    slide.addShape(pptx.ShapeType.line, { x: 0.5, y: 1.1, w: 9, h: 0, line: { color: COLOR_SECONDARY, width: 2 } });

    // Content
    let yPos = 1.5;
    contentArray.forEach(item => {
        if (typeof item === 'string') {
            slide.addText(item, { x: 0.5, y: yPos, w: 9, h: 0.6, fontSize: 20, color: COLOR_TEXT, bullet: true });
            yPos += 0.7;
        } else if (item.type === 'heading') {
            slide.addText(item.text, { x: 0.5, y: yPos, w: 9, h: 0.6, fontSize: 24, bold: true, color: COLOR_PRIMARY });
            yPos += 0.8;
        } else if (item.type === 'quote') {
            slide.addText(item.text, { x: 1.0, y: yPos, w: 8, h: 1.5, fontSize: 22, italic: true, color: COLOR_PRIMARY, fill: "E8EBF0" });
            yPos += 1.8;
        } else if (item.type === 'text') {
            slide.addText(item.text, { x: 0.5, y: yPos, w: 9, h: 0.6, fontSize: 20, color: COLOR_TEXT });
            yPos += 0.7;
        }
    });
}

// 01 - Hook
let slide1 = pptx.addSlide();
slide1.background = { color: COLOR_BG };
slide1.addText("Can You Trust This Message?", { x: 0.5, y: 0.5, w: 9, h: 1, fontSize: 36, bold: true, color: COLOR_PRIMARY, align: "center" });
slide1.addText("அவசரம்!!! நாளை முதல் அனைத்து கல்லூரி மாணவர்களுக்கும் ₹25,000 அரசு உதவி வழங்கப்படுகிறது. உடனே SHARE செய்யுங்கள்!!!", { x: 1, y: 2, w: 8, h: 1.5, fontSize: 28, bold: true, color: "CC0000", fill: "FFCCCC", align: "center" });
slide1.addText("A human user has to decide whether this is trustworthy.\nVision Thamizh analyzes the signals behind that decision.", { x: 0.5, y: 4, w: 9, h: 1, fontSize: 24, color: COLOR_TEXT, align: "center" });

// 02 - Title
addTitleSlide("VISION THAMIZH", "AI-Powered Misinformation Analysis for Tamil & Indian Languages", "Tamil-first • Multimodal • Source-aware • Explainable");

// 03 - Problem
addSlide("Why Regional-Language Misinformation Is Difficult", [
    { type: 'heading', text: "Misinformation reaches users through:" },
    { type: 'text', text: "Text | Images | Voice | Video | Links" },
    { type: 'heading', text: "Why is it hard to detect?" },
    "Tamil + Code-mixing",
    "Emotional / sensational language",
    "Unknown sources",
    "Multimodal content",
    { type: 'quote', text: "The user sees the message. But cannot easily see its credibility." }
]);

// 04 - Gap
addSlide("Why Existing Approaches Are Not Enough", [
    "English-centric ➡️ Tamil-first",
    "Text-only ➡️ Multimodal",
    "Binary prediction ➡️ Risk-based assessment",
    "No source analysis ➡️ Source reliability",
    "No evidence check ➡️ Evidence retrieval",
    "Black-box ➡️ Explainable",
    "No claim analysis ➡️ Claim-level analysis"
]);

// 05 - Differentiation
addSlide("What Makes Vision Thamizh Different?", [
    { type: 'heading', text: "1. TAMIL-FIRST" },
    "Understand Tamil and code-mixed content rather than treating it as generic text.",
    { type: 'heading', text: "2. MULTIMODAL" },
    "Text + Image + Audio + Video + URL",
    { type: 'heading', text: "3. SOURCE + EVIDENCE" },
    "Analyze: Who said it? Where did it come from? What evidence supports it?",
    { type: 'quote', text: "We don't just analyze what the news says; we analyze how it is written and where it comes from." }
]);

// 06 - Architecture
addSlide("How Vision Thamizh Works", [
    { type: 'heading', text: "USER CONTENT (Text | Image | Audio | URL)" },
    { type: 'text', text: "⬇️ CONTENT EXTRACTION (OCR | ASR | HTML)" },
    { type: 'text', text: "⬇️ CONTENT NORMALIZATION" },
    { type: 'text', text: "⬇️ TAMIL NLP" },
    { type: 'text', text: "⬇️ INTELLIGENCE (Linguistic Signals + Source Credibility + Evidence)" },
    { type: 'text', text: "⬇️ WEIGHTED FUSION" },
    { type: 'text', text: "⬇️ CREDIBILITY / RISK SCORE" },
    { type: 'heading', text: "⬇️ EXPLAINABLE RESULT" }
]);

// 07 - Tech
addSlide("Technology Behind the Solution", [
    { type: 'heading', text: "INPUT:" },
    "Text | Image | Audio | Video | URL",
    { type: 'heading', text: "UNDERSTANDING:" },
    "OCR | ASR | Tamil NLP | IndicBERT",
    { type: 'heading', text: "INTELLIGENCE:" },
    "Linguistic analysis | Source scoring | Claim extraction | RAG / evidence",
    { type: 'heading', text: "APPLICATION:" },
    "FastAPI | Database | Web / Mobile / Messaging"
]);

// 08 - Decision
addSlide("How We Make the Decision", [
    "STEP 1 — Understand the language (Tamil normalization + code-mixing)",
    "STEP 2 — Detect suspicious patterns (Urgency, Emotion, Clickbait)",
    "STEP 3 — Understand the claim (WHO, WHAT, WHERE, WHEN)",
    "STEP 4 — Analyze the source (Publisher, Domain, Author, History)",
    "STEP 5 — Find evidence (Retrieve relevant information and compare)",
    "STEP 6 — Fuse the signals ➡️ Final risk / credibility assessment"
]);

// 09 - Demo
addSlide("See Vision Thamizh in Action", [
    { type: 'heading', text: "INPUT: Tamil Message / URL / Image" },
    { type: 'heading', text: "ANALYSIS:" },
    "Language Risk: High urgency, High emotionality",
    "Source Reliability: Low / unknown",
    "Claim: Government monetary scheme",
    "Evidence: Insufficient / Contradicting",
    { type: 'heading', text: "RESULT: HIGH MISINFORMATION RISK" },
    { type: 'quote', text: "Why? The claim contains strong urgency and forwarding language, originates from a low-reliability source, and lacks supporting evidence." }
]);

// 10 - Impact
addSlide("Why This Matters / Who It Helps", [
    { type: 'heading', text: "WHO BENEFITS?" },
    "Students",
    "Families",
    "Regional-language users",
    "Social-media users",
    "Journalists / fact-checkers",
    { type: 'heading', text: "POTENTIAL IMPACT" },
    "Earlier detection ➡️ Better user awareness ➡️ Explainable decisions ➡️ Multilingual expansion"
]);

// 11 - Roadmap
addSlide("Prototype → Real-World Platform", [
    "NOW: Tamil prototype",
    "NEXT: Mobile + Browser",
    "INTEGRATION: WhatsApp + Telegram",
    "SCALE: Tamil → Indian Languages",
    { type: 'heading', text: "VISION: A multilingual AI credibility companion" }
]);

// 12 - Closing
addTitleSlide("VISION THAMIZH", "See the News. Understand the Truth.", "Don't just ask 'Is it fake?' Ask 'Why should I trust it?'");

pptx.writeFile({ fileName: "Ideathon_Vision_Thamizh.pptx" })
    .then(fileName => {
        console.log("created file: " + fileName);
    })
    .catch(err => {
        console.log("Error creating file:", err);
    });
