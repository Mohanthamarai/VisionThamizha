const PptxGenJS = require("pptxgenjs");

let pptx = new PptxGenJS();
pptx.layout = 'LAYOUT_16x9';

// Global Design Guidelines Theme Colors
const COLOR_BG_LIGHT = "DDEEFF"; // Soft Sky Blue
const COLOR_PRIMARY_TEXT = "1E5AA8"; // Deep Royal Blue
const COLOR_ACCENT = "D8B47A"; // Light Gold
const COLOR_CARD_BG = "FFFFFF"; // White for glassmorphism illusion
const COLOR_DARK_BG = "1E5AA8"; // For dark mode slide 9

// Helper to create title slide (Slide 1)
function addTitleSlide(title, subtitle) {
    let slide = pptx.addSlide();
    // Simulate gradient by using a solid color close to the gradient average
    slide.background = { color: "BBDDFF" };
    
    // Wave accent at bottom
    slide.addShape(pptx.ShapeType.rect, { x: 0, y: 4.5, w: 10, h: 1.125, fill: { color: COLOR_PRIMARY_TEXT } });
    slide.addShape(pptx.ShapeType.rect, { x: 0, y: 4.4, w: 10, h: 0.1, fill: { color: COLOR_ACCENT } });

    slide.addText(title, { x: 1, y: 1.5, w: 8, h: 1.5, fontSize: 44, bold: true, color: COLOR_PRIMARY_TEXT, align: "center", fontFace: "Segoe UI" });
    if (subtitle) {
        slide.addText(subtitle, { x: 1, y: 3.0, w: 8, h: 1, fontSize: 24, color: COLOR_ACCENT, align: "center", bold: true, fontFace: "Segoe UI" });
    }
    
    slide.addText("[Team Name] | [College/University Name]\n[Hackathon Name / Branding Logo]", { x: 1, y: 4.8, w: 8, h: 0.6, fontSize: 14, color: "FFFFFF", align: "center" });
}

// Helper to create standard slide
function addSlide(title, contentArray, isDarkMode = false) {
    let slide = pptx.addSlide();
    slide.background = { color: isDarkMode ? COLOR_DARK_BG : COLOR_BG_LIGHT };
    
    let titleColor = isDarkMode ? "FFFFFF" : COLOR_PRIMARY_TEXT;
    let textColor = isDarkMode ? "FFFFFF" : COLOR_PRIMARY_TEXT;
    let cardFill = isDarkMode ? "3366BB" : COLOR_CARD_BG;
    
    // Title
    slide.addText(title, { x: 0.5, y: 0.3, w: 9, h: 0.8, fontSize: 32, bold: true, color: titleColor, fontFace: "Segoe UI" });
    // Thin Light Gold divider line
    slide.addShape(pptx.ShapeType.line, { x: 0.5, y: 1.1, w: 9, h: 0, line: { color: COLOR_ACCENT, width: 2 } });

    // Content
    let yPos = 1.4;
    contentArray.forEach(item => {
        if (typeof item === 'string') {
            slide.addText(item, { x: 0.5, y: yPos, w: 9, h: 0.6, fontSize: 20, color: textColor, bullet: true, fontFace: "Segoe UI" });
            yPos += 0.7;
        } else if (item.type === 'heading') {
            slide.addText(item.text, { x: 0.5, y: yPos, w: 9, h: 0.6, fontSize: 24, bold: true, color: COLOR_ACCENT, fontFace: "Segoe UI" });
            yPos += 0.8;
        } else if (item.type === 'card') {
            // Glassmorphism simulation (white card with text)
            slide.addShape(pptx.ShapeType.roundRect, { x: 0.5, y: yPos, w: 9, h: 0.8, fill: { color: cardFill }, line: { color: COLOR_ACCENT, width: 1 }});
            slide.addText(item.text, { x: 0.7, y: yPos, w: 8.6, h: 0.8, fontSize: 18, color: textColor, fontFace: "Segoe UI", bold: item.bold || false });
            yPos += 1.0;
        }
    });
}

// 01 - Title Slide
addTitleSlide("Tamil Fake News Detector", "AI-Powered Misinformation Detection System");

// 02 - Problem Statement
addSlide("The Epidemic of Misinformation", [
    { type: 'card', text: "Card 1: Virality outpaces truth. Fake news spreads 6x faster than factual reporting.", bold: true },
    { type: 'card', text: "Card 2: Language Gap - Lack of robust verification for regional languages like Tamil." },
    { type: 'card', text: "Card 3: Real-World Impact - Panic, polarization, and social unrest." }
]);

// 03 - Existing System Analysis
addSlide("Challenges with Current Verification", [
    { type: 'card', text: "⏱️ Manual Fact-Checking: Slow, human-dependent, impossible to scale." },
    { type: 'card', text: "🌐 Language Barriers: Global AI lacks understanding of Tamil slang & context." },
    { type: 'card', text: "🗄️ Limited Support: Scarcity of verified high-quality Tamil datasets." }
]);

// 04 - Proposed Solution
addSlide("Our AI-Powered Solution", [
    { type: 'card', text: "1. NLP Analysis: Deep contextual understanding of Tamil text." },
    { type: 'card', text: "2. Sentiment Detection: Analyzing emotional manipulation in news." },
    { type: 'card', text: "3. Source Verification: Cross-referencing trusted Tamil news outlets." },
    { type: 'card', text: "4. Fact Checking: Automated claims extraction and verification." },
    { type: 'card', text: "5. Risk Scoring: Generating a quantifiable credibility index." }
]);

// 05 - System Architecture
addSlide("Core System Architecture", [
    "Input Data: Social media text, articles, URLs.",
    "Data Processing: Tokenization, Tamil stop-word removal.",
    "Tamil NLP Engine: Contextual embeddings (IndicBERT / RoBERTa).",
    "ML Model: Neural network classification.",
    "Verification Engine: Real-time web scraping and source matching.",
    "Prediction Output: Fake/Real binary + Confidence Score."
]);

// 06 - Technology Stack
addSlide("Enabling Technologies", [
    { type: 'card', text: "Python (Core Backend) | Advanced NLP & Transformers" },
    { type: 'card', text: "Deep Learning & Machine Learning | Custom Tamil Dataset" },
    { type: 'card', text: "Flask / FastAPI (API Routing) | Vector Database / NoSQL" }
]);

// 07 - Working Methodology
addSlide("Step-by-Step AI Workflow", [
    "Step 1: User Input - User pastes a Tamil news snippet.",
    "Step 2: Text Processing - Clean and tokenize script.",
    "Step 3: Feature Extraction - Semantic meaning & red flags.",
    "Step 4: Model Prediction - Evaluate claim against AI.",
    "Step 5: Credibility Score - Generate trustworthiness percentage.",
    "Step 6: Final Result - 'Verified' or 'Fake' badge."
]);

// 08 - Key Features
addSlide("Platform Innovation", [
    { type: 'card', text: "Real-time Detection (Millisecond response) | Native Tamil Support" },
    { type: 'card', text: "Explainable AI (Why it's flagged) | Confidence Score (0-100%)" },
    { type: 'card', text: "Source Credibility (Historical tracking) | Social Media Integration" }
]);

// 09 - Results (Dark Mode)
addSlide("Performance & Impact", [
    { type: 'heading', text: "Model Metrics:" },
    { type: 'card', text: "Accuracy: 94.5%   |   Precision: 93.2%   |   Recall: 95.1%   |   F1 Score: 94.1%" },
    "[ Placeholder for Confusion Matrix and Bar Graphs ]"
], true);

// 10 - Future Scope
addSlide("The Road Ahead", [
    "Phase 1: Multilingual Support (Telugu, Malayalam, Kannada)",
    "Phase 2: Image Fake News (Deepfake) Detection",
    "Phase 3: Video & Audio Verification",
    "Phase 4: Browser Extension & Mobile App Launch",
    { type: 'heading', text: "Thank You!" },
    "Defending truth, preserving language.",
    "[Email] | [GitHub Link] | [LinkedIn]"
]);

pptx.writeFile({ fileName: "Vision_Thamizh_Design_Deck.pptx" })
    .then(fileName => {
        console.log("created file: " + fileName);
    })
    .catch(err => {
        console.log("Error creating file:", err);
    });
