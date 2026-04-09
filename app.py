# app.py - Backend server (papkasiz versiya)
from flask import Flask, jsonify, request, send_file
import random
import time
import json
import os

app = Flask(__name__)

# Savollar bazasini yuklash
def load_questions():
    try:
        with open('questions.json', 'r', encoding='utf-8') as f:
            return json.load(f)
    except:
        # Agar fayl bo'sh yoki yo'q bo'lsa, namunaviy savol qaytarish
        return [{
            "id": 1,
            "kategoriya": "Namuna",
            "savol": "Bu namunaviy savol. Iltimos questions.json faylini to'ldiring.",
            "variantlar": ["A", "B", "C", "D"],
            "javob": 0,
            "izoh": "Namunaviy izoh",
            "qiyinlik": "oson"
        }]

SAVOLLAR = load_questions()

# Sun'iy intellekt ismlari
BOT_ISMLAR = [
    {"ism": "Jasur", "emoji": "😎", "daraja": "Usta"},
    {"ism": "Dilnoza", "emoji": "😇", "daraja": "O'rta"},
    {"ism": "Bobur", "emoji": "🤓", "daraja": "Boshlovchi"},
    {"ism": "Madina", "emoji": "😊", "daraja": "Usta"},
    {"ism": "Sherzod", "emoji": "🔥", "daraja": "Professional"}
]

@app.route('/')
def index():
    return send_file('index.html')

@app.route('/style.css')
def style():
    return send_file('style.css')

@app.route('/script.js')
def script():
    return send_file('script.js')

@app.route('/api/start_duel', methods=['POST'])
def start_duel():
    data = request.json
    savol_soni = data.get('savol_soni', 5)
    
    raqib = random.choice(BOT_ISMLAR)
    
    if savol_soni > len(SAVOLLAR):
        savol_soni = len(SAVOLLAR)
    
    duel_savollar = random.sample(SAVOLLAR, savol_soni)
    
    for savol in duel_savollar:
        variantlar = savol['variantlar'].copy()
        togri_javob = variantlar[savol['javob']]
        random.shuffle(variantlar)
        savol['variantlar'] = variantlar
        savol['javob'] = variantlar.index(togri_javob)
    
    return jsonify({
        "status": "success",
        "raqib": raqib,
        "savollar": duel_savollar,
        "jami_savollar": savol_soni
    })

@app.route('/api/bot_answer', methods=['POST'])
def bot_answer():
    data = request.json
    savol = data['savol']
    bot_darajasi = data.get('bot_darajasi', 'O\'rta')
    
    ehtimollar = {
        "Boshlovchi": 60,
        "O'rta": 75,
        "Usta": 85,
        "Professional": 92
    }
    
    correct_chance = ehtimollar.get(bot_darajasi, 75)
    time.sleep(random.uniform(1.5, 4.5))
    
    is_correct = random.choices([True, False], weights=[correct_chance, 100 - correct_chance], k=1)[0]
    
    if is_correct:
        javob_index = savol['javob']
    else:
        wrong_options = [i for i in range(4) if i != savol['javob']]
        javob_index = random.choice(wrong_options) if wrong_options else 0
    
    return jsonify({
        "status": "success",
        "javob_index": javob_index,
        "emoji": "✅" if is_correct else "😅",
        "is_correct": is_correct
    })

@app.route('/api/all_questions')
def all_questions():
    return jsonify(SAVOLLAR)

@app.route('/api/random_questions')
def random_questions():
    count = request.args.get('count', 10, type=int)
    if count > len(SAVOLLAR):
        count = len(SAVOLLAR)
    return jsonify(random.sample(SAVOLLAR, count))

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)