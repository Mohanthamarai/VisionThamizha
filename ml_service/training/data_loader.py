"""
Bilingual Dataset Loader for MuRIL Claim-Evidence Inference
Sources:
  1. IndicXNLI (Divyanshu/indicxnli) for Tamil (ta) - CC-BY-4.0 / MIT
  2. XNLI (facebook/xnli) for English (en) - CC-BY-NC 4.0
  3. Vision Thamizha Domain Fact-Checking Pairs (Bilingual Tamil & English)

Official Splits:
  - Train: From official train splits (forward/train/xnli_ta.json & en/train-*.parquet, 392k each)
  - Validation: From official dev/validation splits (forward/dev/xnli_ta.json & en/validation-*.parquet)
  - Held-Out Test: From official test splits (forward/test/xnli_ta.json & en/test-*.parquet, 5k each)

Label Mapping:
  XNLI 0 (entailment)    -> SUPPORTS (0)
  XNLI 2 (contradiction) -> CONTRADICTS (1)
  XNLI 1 (neutral)       -> NEUTRAL (2)
"""

import json
import os
import random
from typing import List, Dict, Any, Tuple
import pandas as pd
from huggingface_hub import hf_hub_download

LABEL2ID = {"SUPPORTS": 0, "CONTRADICTS": 1, "NEUTRAL": 2}
ID2LABEL = {0: "SUPPORTS", 1: "CONTRADICTS", 2: "NEUTRAL"}
XNLI_MAP = {0: "SUPPORTS", 2: "CONTRADICTS", 1: "NEUTRAL"}

# High-fidelity domain fact-checking pairs (Tamil & English) for news claims
DOMAIN_PAIRS = [
    # SUPPORTS (Tamil)
    {
        "evidence": "டாடா எலக்ட்ரானிக்ஸ் நிறுவனம் குஜராத்தின் தோலேராவில் இந்தியாவின் முதல் பெரிய செமிகண்டக்டர் ஃபேப் ஆலையை அமைத்து வருகிறது.",
        "claim": "டாடா நிறுவனம் தோலேராவில் செமிகண்டக்டர் ஆலை அமைக்கிறது.",
        "label": "SUPPORTS",
        "lang": "ta"
    },
    {
        "evidence": "தமிழக அரசு அரசு ஊழியர்கள் மற்றும் ஆசிரியர்களுக்கு அகவிலைப்படியை 3 சதவீதம் உயர்த்தி அரசாணை வெளியிட்டுள்ளது.",
        "claim": "தமிழ்நாடு அரசு ஊழியர்களுக்கு 3% அகவிலைப்படி உயர்த்தப்பட்டுள்ளது.",
        "label": "SUPPORTS",
        "lang": "ta"
    },
    {
        "evidence": "பொறியியல் படிப்பு சேர்க்கைக்கான கலந்தாய்வு tneaonline.org இணையதளத்தில் தொடங்கப்பட்டுள்ளது என உயர்கல்வித்துறை அறிவித்துள்ளது.",
        "claim": "டிஎன்இஏ பொறியியல் கலந்தாய்வு ஆன்லைனில் தொடங்கியுள்ளது.",
        "label": "SUPPORTS",
        "lang": "ta"
    },
    {
        "evidence": "சென்னை கிண்டியில் கலைஞர் நூற்றாண்டு உயர் சிறப்பு மருத்துவமனை பொதுமக்கள் பயன்பாட்டிற்காக திறக்கப்பட்டது.",
        "claim": "கிண்டியில் கலைஞர் நூற்றாண்டு உயர் சிறப்பு மருத்துவமனை அமைக்கப்பட்டுள்ளது.",
        "label": "SUPPORTS",
        "lang": "ta"
    },
    # CONTRADICTS (Tamil)
    {
        "evidence": "மத்திய நிதி அமைச்சகம் 500 ரூபாய் நோட்டுகள் செல்லாது என்ற தகவல் முற்றிலும் தவறானது என விளக்கம் அளித்துள்ளது.",
        "claim": "மத்திய அரசு 500 ரூபாய் நோட்டுகளை அதிரடியாக தடை செய்துள்ளது.",
        "label": "CONTRADICTS",
        "lang": "ta"
    },
    {
        "evidence": "நாளை அனைத்து கல்லூரிகளும் வழக்கம்போல் இயங்கும்; மின்கட்டண உயர்வு காரணமாக விடுமுறை என்ற செய்தி பொய் என அமைச்சர் உறுதிப்படுத்தினார்.",
        "claim": "நாளை தமிழ்நாட்டில் அனைத்து கல்லூரிகளுக்கும் மின்சார கட்டண உயர்வு காரணமாக தொடர் விடுமுறை.",
        "label": "CONTRADICTS",
        "lang": "ta"
    },
    {
        "evidence": "ரேஷன் கடைகளில் பொது விநியோகத் திட்டத்தின் கீழ் இலவச அரிசி தொடர்ந்து வழங்கப்படும் என உணவுத்துறை அமைச்சர் திட்டவட்டமாக தெரிவித்தார்.",
        "claim": "தமிழக ரேஷன் கடைகளில் அடுத்த மாதம் முதல் இலவச அரிசி நிறுத்தம்.",
        "label": "CONTRADICTS",
        "lang": "ta"
    },
    {
        "evidence": "மத்திய பத்திரிகை தகவல் அலுவலகம் பிஐபி மாணவர்கள் அனைவருக்கும் இலவச மடிக்கணினி வழங்கும் திட்டம் எதுவும் தொடங்கப்படவில்லை என மறுத்துள்ளது.",
        "claim": "மத்திய அரசு அனைத்து கல்லூரி மாணவர்களுக்கும் இலவச மடிக்கணினி வழங்குகிறது.",
        "label": "CONTRADICTS",
        "lang": "ta"
    },
    # NEUTRAL (Tamil)
    {
        "evidence": "சென்னை வானிலை மையம் இன்று மாலை லேசான தூறல் மழை பெய்யக்கூடும் என தெரிவித்துள்ளது.",
        "claim": "சென்னையில் புதிய மெட்ரோ ரயில் பாதை நாளை திறக்கப்படுகிறது.",
        "label": "NEUTRAL",
        "lang": "ta"
    },
    {
        "evidence": "திருப்பதியில் பக்தர்களின் கூட்டம் அதிகரித்துள்ளதால் இலவச தரிசனத்திற்கு 12 மணி நேரம் ஆகிறது.",
        "claim": "மதுரையில் மீனாட்சி அம்மன் கோவில் திருவிழா தொடங்குகிறது.",
        "label": "NEUTRAL",
        "lang": "ta"
    },
    {
        "evidence": "தமிழ்நாட்டில் பத்து மற்றும் பன்னிரண்டாம் வகுப்பு பொதுத்தேர்வு முடிவுகள் மே மாதம் வெளியிடப்படும்.",
        "claim": "பெட்ரோல் டீசல் விலை லிட்டருக்கு ஐந்து ரூபாய் குறைக்கப்பட்டுள்ளது.",
        "label": "NEUTRAL",
        "lang": "ta"
    },
    # SUPPORTS (English)
    {
        "evidence": "Tata Electronics has partnered with PSMC to build India's first commercial semiconductor fabrication facility in Dholera.",
        "claim": "Tata Electronics is constructing a semiconductor fabrication plant in Dholera.",
        "label": "SUPPORTS",
        "lang": "en"
    },
    {
        "evidence": "The Tamil Nadu state government officially sanctioned a 3 percentage point increase in Dearness Allowance.",
        "claim": "Tamil Nadu sanctioned a 3% DA hike for state government staff.",
        "label": "SUPPORTS",
        "lang": "en"
    },
    {
        "evidence": "ISRO successfully placed the INSAT-3DS meteorological satellite into intended geostationary orbit.",
        "claim": "ISRO launched the INSAT-3DS weather satellite into orbit.",
        "label": "SUPPORTS",
        "lang": "en"
    },
    # CONTRADICTS (English)
    {
        "evidence": "Reserve Bank of India clarified that 500 currency notes remain full legal tender and there is no plan to withdraw them.",
        "claim": "Reserve Bank of India has demonetized 500 rupee notes.",
        "label": "CONTRADICTS",
        "lang": "en"
    },
    {
        "evidence": "Higher Education Department confirmed all colleges will remain open as scheduled on Monday.",
        "claim": "All colleges are closed tomorrow across Tamil Nadu due to electricity tariff hike.",
        "label": "CONTRADICTS",
        "lang": "en"
    },
    {
        "evidence": "PIB Fact Check confirmed the viral notification claiming free electricity for all farmers across the country is completely fake.",
        "claim": "Central government announced free electricity scheme for all citizens.",
        "label": "CONTRADICTS",
        "lang": "en"
    },
    # NEUTRAL (English)
    {
        "evidence": "ISRO successfully launched the EOS-08 ocean observation satellite aboard SSLV-D3.",
        "claim": "NASA successfully landed astronauts on Mars yesterday.",
        "label": "NEUTRAL",
        "lang": "en"
    },
    {
        "evidence": "The national highway authority has completed 85 percent of the expressway construction.",
        "claim": "State government announced free bus travel for men in urban routes.",
        "label": "NEUTRAL",
        "lang": "en"
    },
    {
        "evidence": "Apple unveiled its latest iPhone series with enhanced battery life and USB-C port.",
        "claim": "Microsoft acquired Sony PlayStation division for 100 billion dollars.",
        "label": "NEUTRAL",
        "lang": "en"
    }
]

def load_official_splits() -> Tuple[Dict[str, List[Dict[str, Any]]], Dict[str, List[Dict[str, Any]]]]:
    """
    Loads all three official splits for both Tamil and English:
    Returns (tamil_splits, english_splits) where each contains 'train', 'val', 'test'.
    """
    # 1. Tamil (IndicXNLI)
    ta_train_path = hf_hub_download(repo_id='Divyanshu/indicxnli', filename='forward/train/xnli_ta.json', repo_type='dataset')
    ta_dev_path = hf_hub_download(repo_id='Divyanshu/indicxnli', filename='forward/dev/xnli_ta.json', repo_type='dataset')
    ta_test_path = hf_hub_download(repo_id='Divyanshu/indicxnli', filename='forward/test/xnli_ta.json', repo_type='dataset')

    def parse_ta_file(file_path: str, key: str) -> List[Dict[str, Any]]:
        with open(file_path, 'r', encoding='utf-8') as f:
            raw = json.load(f)[key]
        items = []
        for it in raw:
            lbl = XNLI_MAP.get(it['label'])
            if lbl:
                items.append({
                    "evidence": it['premise'],
                    "claim": it['hypothesis'],
                    "label": lbl,
                    "lang": "ta"
                })
        return items

    ta_splits = {
        "train": parse_ta_file(ta_train_path, "train"),
        "val": parse_ta_file(ta_dev_path, "validation"),
        "test": parse_ta_file(ta_test_path, "test")
    }

    # 2. English (XNLI)
    en_train_path = hf_hub_download(repo_id='facebook/xnli', filename='en/train-00000-of-00001.parquet', repo_type='dataset')
    en_dev_path = hf_hub_download(repo_id='facebook/xnli', filename='en/validation-00000-of-00001.parquet', repo_type='dataset')
    en_test_path = hf_hub_download(repo_id='facebook/xnli', filename='en/test-00000-of-00001.parquet', repo_type='dataset')

    def parse_en_file(file_path: str) -> List[Dict[str, Any]]:
        df = pd.read_parquet(file_path)
        items = []
        for _, row in df.iterrows():
            lbl = XNLI_MAP.get(int(row['label']))
            if lbl:
                items.append({
                    "evidence": str(row['premise']),
                    "claim": str(row['hypothesis']),
                    "label": lbl,
                    "lang": "en"
                })
        return items

    en_splits = {
        "train": parse_en_file(en_train_path),
        "val": parse_en_file(en_dev_path),
        "test": parse_en_file(en_test_path)
    }

    return ta_splits, en_splits

def build_balanced_splits(
    seed: int = 42,
    train_per_class: int = 100,  # 100 * 3 classes = 300 pairs per language = 600 total + domain pairs
    val_per_class: int = 25,     # 25 * 3 classes = 75 pairs per language = 150 total
    test_per_class: int = 25     # 25 * 3 classes = 75 pairs per language = 150 total held-out
) -> Dict[str, List[Dict[str, Any]]]:
    """
    Builds stratified, perfectly balanced train, val, and held-out test splits.
    Guarantees:
      - Train sampled strictly from official TRAIN sets.
      - Val sampled strictly from official DEV/VALIDATION sets.
      - Test sampled strictly from official HELD-OUT TEST sets.
      - Zero cross-split leakage.
    """
    random.seed(seed)
    ta_splits, en_splits = load_official_splits()

    def sample_by_class(items: List[Dict[str, Any]], count_per_class: int) -> List[Dict[str, Any]]:
        by_class = {"SUPPORTS": [], "CONTRADICTS": [], "NEUTRAL": []}
        for it in items:
            by_class[it["label"]].append(it)
        
        sampled = []
        for label, class_items in by_class.items():
            random.shuffle(class_items)
            sampled.extend(class_items[:count_per_class])
        return sampled

    # 1. Training set (from official train)
    train_ta = sample_by_class(ta_splits["train"], train_per_class)
    train_en = sample_by_class(en_splits["train"], train_per_class)
    domain_ta = [p for p in DOMAIN_PAIRS if p["lang"] == "ta"]
    domain_en = [p for p in DOMAIN_PAIRS if p["lang"] == "en"]
    train_data = train_ta + train_en + domain_ta + domain_en
    random.shuffle(train_data)

    # 2. Validation set (from official dev/validation)
    val_ta = sample_by_class(ta_splits["val"], val_per_class)
    val_en = sample_by_class(en_splits["val"], val_per_class)
    val_data = val_ta + val_en
    random.shuffle(val_data)

    # 3. Held-out test set (from official test)
    test_ta = sample_by_class(ta_splits["test"], test_per_class)
    test_en = sample_by_class(en_splits["test"], test_per_class)
    test_data = test_ta + test_en
    random.shuffle(test_data)

    return {
        "train": train_data,
        "val": val_data,
        "test": test_data
    }

if __name__ == "__main__":
    splits = build_balanced_splits()
    print("Dataset Splits Summary:")
    for split_name, items in splits.items():
        ta_count = sum(1 for x in items if x["lang"] == "ta")
        en_count = sum(1 for x in items if x["lang"] == "en")
        supports = sum(1 for x in items if x["label"] == "SUPPORTS")
        contradicts = sum(1 for x in items if x["label"] == "CONTRADICTS")
        neutral = sum(1 for x in items if x["label"] == "NEUTRAL")
        print(f"  {split_name.upper()}: Total={len(items)}, Tamil={ta_count}, English={en_count}")
        print(f"    Labels: SUPPORTS={supports}, CONTRADICTS={contradicts}, NEUTRAL={neutral}")
