# 🚜 Tractor-game — Farming / Off-road सिमुलेटर (रेत पर टेस्ट)

15+1 बीघा रेत का खेत, टीला, डिग्गी — और उस पर **Jolt Physics** से चलती असली जैसी गाड़ियाँ।
रेत में धँसना, पटरियाँ बनना, फँसना, पहिया घुमाकर गड्ढा खोदना, इंजन की आवाज़ — सब शामिल।

## ▶ कैसे चलाएँ
यह गेम कई फ़ाइलों से बना है, इसलिए `index.html` को सीधे (file://) खोलने से नहीं चलेगा। **सर्वर** चाहिए:

* **GitHub Pages (सबसे आसान):** Settings → Pages → Source: `main` branch, `/ (root)`. फिर
  `https://program2121.github.io/Tractor-game/` खोलो।
* **फ़ोन पर Acode:** प्रोजेक्ट फ़ोल्डर खोलकर Acode का "Preview / Run" (सर्वर के साथ) चलाओ।
* **कंप्यूटर:** फ़ोल्डर में `python3 -m http.server 8000` → `http://localhost:8000`।

## 🎮 कंट्रोल
| बटन | काम |
|---|---|
| 🔑 स्टार्ट / ⏹ बंद | इंजन चालू / बंद |
| ▲ एक्सीलरेटर / ■ ब्रेक | गति |
| ◀ ▶ या स्टीयरिंग-व्हील (🎮 से बदलो) | मोड़ |
| ⬆️ आगे / ⬇️ पीछे | गियर की दिशा |
| 🚜 बदलो | गाड़ी की सूची → कैमरा घूमते हुए उस तक जाता है → ✔ चलाओ |
| 💡 लाइट, ⚠️ हैज़र्ड, 🔧 बोनट, 🌙 रात | लाइट्स वग़ैरह |
| ⚙️ सेटिंग | HP, वज़न, रेत का प्रकार, 4WD, आवाज़, पटरियाँ मिटाना |
| कीबोर्ड | W A S D, L K O N M R T Y V |

## 📁 फ़ोल्डर
```
index.html            सिर्फ़ ढाँचा + बटन; स्क्रिप्ट का क्रम यहीं तय है
css/style.css
libs/                 three.js, Jolt, Draco (वर्ज़न तय रखने के लिए यहीं रखे हैं)
assets/models/        चलाने वाली GLB फ़ाइलें (हर गाड़ी की अलग)
assets/models_src/    मूल (बिना compress) GLB
js/config/            soils.js (मिट्टी के नंबर), vehicles.js (गाड़ियों की सूची)  ← ज़्यादातर बदलाव यहीं
js/world/             field.js (खेत की माप), terrain*.js (रेत का मेश/पटरियाँ), field_objects.js
js/physics/sim.js     Jolt world + पहिये + रेत terramechanics + इंजन
js/vehicles/          builders.js (मॉडल से गाड़ी), manager.js
js/audio/             engine-dsp.js (इंजन-सिंथ), audio.js
js/fx/particles.js    रेत/धूल/धुआँ
js/ui/                controls.js, showroom.js
js/core/              scene.js, status.js, camera_fly.js
js/main.js            लोडिंग + मुख्य लूप
docs/GUIDE.md         आगे का विकास-गाइड (क्या-क्या चाहिए)
```
स्क्रिप्ट सामान्य (classic) हैं और एक ही global दायरा साझा करती हैं; इसलिए `index.html` में दिया क्रम बदलना मत।

## ➕ नई गाड़ी जोड़ना
1. GLB को `assets/models/` में रखो (नाम-नियम `docs/GUIDE.md` में)।
2. `js/config/vehicles.js` में `VEH_DEFS` में एक एंट्री जोड़ो (`file`, `phys`, `snd`, `view`, `chase`, पार्किंग जगह)।
3. ट्रैक्टर जैसी बनावट (`Wheel_FL…`, `Steer_FL…`) हो तो `build: buildTractorKind` ही चलेगा; वरना `js/vehicles/builders.js` में नया बिल्डर।

## 🏜 नई मिट्टी
`js/config/soils.js` में एक एंट्री (n, kc, kphi, c, phi, K) जोड़ो और `index.html` के `set-sand` ड्रॉपडाउन में नाम।

## ⚠ लाइसेंस
`assets/models/` की 3D फ़ाइलें अलग-अलग लेखकों की हैं (जैसे CGTrader)। **पब्लिक रेपो में उनका सीधा वितरण उनके लाइसेंस से मना हो सकता है।**
अगर आपका लाइसेंस इसकी इजाज़त नहीं देता, रेपो को Private कर दो या मॉडल फ़ाइलें रेपो से हटा दो।
