/* truck-specs-data.js — verified optional truck specifications (source: official Mercedes-Benz / Daimler Truck data sheets).
   Generated from truck-specs-catalog.json. Attached to window so it works offline with no build step. */
(function () {
  "use strict";
  window.TRUCK_SPECS_CATALOG = {
 "meta": {
  "version": 1,
  "generatedAt": "2026-12-12",
  "language_note": "label_* = spec row label; text_* = value; line_* = 'label: value'. In the app map to specRows {l,v}.",
  "rules": [
   "Only values read from official Mercedes-Benz / Daimler Truck regional or national sites or official data sheets. No guessed values.",
   "Official sheets are from other markets (Türkiye, UK, N. Macedonia, Finland). Engine rating/torque/displacement/gearbox type are type-defining. Items with varies_by_vehicle=true (fuel tank, cab, retarder, wheelbase, equipment, weights) depend on the actual truck and should be confirmed against the chassis before selecting.",
   "No official GCC/JCV (JIPCO) per-model datasheet was found online; jipco.com.sa has no technical-data pages. Re-check with Juffali product team for Saudi-config values."
  ],
  "appBasicSpecsAlreadyInQuotes": "Direct quote (AR/EN): engine type text, engine HP, cylinders, gearbox type, tyres, steering, braking, front/rear axle capacity, fifth wheel. Rajhi: vehicle type, model, year, engine size/HP, gearbox, tyres, rear axle capacity, weight (+ addon weight/payload)."
 },
 "models": [
  {
   "modelKey": "actros-l-1851",
   "name": "Mercedes-Benz Actros L 1851 LS 4x2 (MP5)",
   "appliesToPresetKeys": [
    "mp5-1851"
   ],
   "appliesToTruckModels": [
    "Mercedes-Benz Actros 1851",
    "Mercedes-Benz Actros MP5",
    "MP5 ACTROS"
   ],
   "sourceMarket": "Türkiye (Mercedes-Benz Türk, official)",
   "coverage": "verified",
   "sources": [
    {
     "title": "Mercedes-Benz Türk – Actros L tractor technical & equipment brochure (1848/1851/1853 LS 4x2), Oct 2023",
     "url": "https://stcorpwebblobprod.blob.core.windows.net/pcorpblob/actroslcekicibrosur184818511853ls2023ekim_2023-10-1620231016T062931752.pdf"
    }
   ],
   "optionalSpecs": [
    {
     "id": "actros-l-1851-engine",
     "category": "engine",
     "label_en": "Engine",
     "label_ar": "الماكينة",
     "label_de": "Motor",
     "text_ar": "محرك OM 471 الجيل الثالث، 6 أسطوانات على شكل I، سعة 12.8 لتر (12,809 سم³).",
     "text_en": "OM 471 (3rd generation) in-line 6-cylinder diesel, 12.8 L (12,809 cc).",
     "line_ar": "الماكينة: محرك OM 471 الجيل الثالث، 6 أسطوانات على شكل I، سعة 12.8 لتر (12,809 سم³).",
     "line_en": "Engine: OM 471 (3rd generation) in-line 6-cylinder diesel, 12.8 L (12,809 cc).",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "actros-l-1851-power",
     "category": "engine",
     "label_en": "Power / torque",
     "label_ar": "القدرة وعزم الدوران",
     "label_de": "Leistung / Drehmoment",
     "text_ar": "375 كيلوواط (510 حصان) عند 1600 د/د، وعزم 2500 نيوتن.متر عند 1100 د/د.",
     "text_en": "375 kW (510 PS) at 1,600 rpm; max. torque 2,500 Nm at 1,100 rpm.",
     "line_ar": "القدرة وعزم الدوران: 375 كيلوواط (510 حصان) عند 1600 د/د، وعزم 2500 نيوتن.متر عند 1100 د/د.",
     "line_en": "Power / torque: 375 kW (510 PS) at 1,600 rpm; max. torque 2,500 Nm at 1,100 rpm.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "actros-l-1851-gearbox",
     "category": "transmission",
     "label_en": "Gearbox",
     "label_ar": "علبة التروس",
     "label_de": "Getriebe",
     "text_ar": "باور شفت G 281-12 أوتوماتيكي، 12 سرعة أمامية + 4 خلفية، قابض (كلتش) بقرص واحد جاف 430 مم.",
     "text_en": "PowerShift Advanced G 281-12 automated gearbox, 12 forward + 4 reverse; single dry-plate clutch, 430 mm.",
     "line_ar": "علبة التروس: باور شفت G 281-12 أوتوماتيكي، 12 سرعة أمامية + 4 خلفية، قابض (كلتش) بقرص واحد جاف 430 مم.",
     "line_en": "Gearbox: PowerShift Advanced G 281-12 automated gearbox, 12 forward + 4 reverse; single dry-plate clutch, 430 mm.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "actros-l-1851-axles",
     "category": "chassis",
     "label_en": "Axles & suspension",
     "label_ar": "المحاور والتعليق",
     "label_de": "Achsen & Federung",
     "text_ar": "محور أمامي 7.5 طن (نوابض ورقية بشريحتين)، محور خلفي هيبويد 13 طن، تعليق هوائي للمحور الخلفي، مثبّت جانبي أمامي.",
     "text_en": "Front axle 7.5 t (2-leaf springs); rear hypoid axle 13.0 t, crown wheel 440 mm; air suspension on rear axle; front stabiliser.",
     "line_ar": "المحاور والتعليق: محور أمامي 7.5 طن (نوابض ورقية بشريحتين)، محور خلفي هيبويد 13 طن، تعليق هوائي للمحور الخلفي، مثبّت جانبي أمامي.",
     "line_en": "Axles & suspension: Front axle 7.5 t (2-leaf springs); rear hypoid axle 13.0 t, crown wheel 440 mm; air suspension on rear axle; front stabiliser.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "actros-l-1851-frame",
     "category": "chassis",
     "label_en": "Chassis frame",
     "label_ar": "الشاسيه",
     "label_de": "Fahrgestellrahmen",
     "text_ar": "إطار U عالي المتانة بسماكة 6 مم (فولاذ S600 MC).",
     "text_en": "High-strength U-profile frame, 6 mm thick (S600 MC steel).",
     "line_ar": "الشاسيه: إطار U عالي المتانة بسماكة 6 مم (فولاذ S600 MC).",
     "line_en": "Chassis frame: High-strength U-profile frame, 6 mm thick (S600 MC steel).",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "actros-l-1851-brakes",
     "category": "brakes",
     "label_en": "Brakes",
     "label_ar": "المكابح",
     "label_de": "Bremsen",
     "text_ar": "أقراص على المحورين الأمامي والخلفي، نظام EBS مع ABS وASR، فرامل محرك Powerbrake بقدرة 425 كيلوواط، فرملة انتظار إلكترونية مع وظيفة HOLD.",
     "text_en": "Disc brakes front and rear; EBS with ABS and ASR; Powerbrake engine brake 425 kW; electronic parking brake with HOLD function.",
     "line_ar": "المكابح: أقراص على المحورين الأمامي والخلفي، نظام EBS مع ABS وASR، فرامل محرك Powerbrake بقدرة 425 كيلوواط، فرملة انتظار إلكترونية مع وظيفة HOLD.",
     "line_en": "Brakes: Disc brakes front and rear; EBS with ABS and ASR; Powerbrake engine brake 425 kW; electronic parking brake with HOLD function.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "actros-l-1851-retarder",
     "category": "brakes",
     "label_en": "Retarder",
     "label_ar": "الريتاردر",
     "label_de": "Retarder",
     "text_ar": "ريتاردر (فرامل مساعدة) بقدرة 450 كيلوواط.",
     "text_en": "Retarder (auxiliary brake), 450 kW.",
     "line_ar": "الريتاردر: ريتاردر (فرامل مساعدة) بقدرة 450 كيلوواط.",
     "line_en": "Retarder: Retarder (auxiliary brake), 450 kW.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    },
    {
     "id": "actros-l-1851-cab",
     "category": "cab",
     "label_en": "Cab",
     "label_ar": "الكابينة",
     "label_de": "Fahrerhaus",
     "text_ar": "كابينة GigaSpace بسريرين، عرض 2.5 م، أرضية مسطحة.",
     "text_en": "GigaSpace double-bunk cab, 2.5 m wide, flat floor.",
     "line_ar": "الكابينة: كابينة GigaSpace بسريرين، عرض 2.5 م، أرضية مسطحة.",
     "line_en": "Cab: GigaSpace double-bunk cab, 2.5 m wide, flat floor.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    },
    {
     "id": "actros-l-1851-fuel",
     "category": "fuel",
     "label_en": "Fuel / AdBlue tanks",
     "label_ar": "خزانات الوقود",
     "label_de": "Tanks",
     "text_ar": "خزانات وقود ألومنيوم مزدوجة بسعة 1,110 لتر (680 + 430)، وخزان AdBlue 120 لتر.",
     "text_en": "Dual aluminium fuel tanks, 1,110 L total (680 + 430 L); AdBlue tank 120 L.",
     "line_ar": "خزانات الوقود: خزانات وقود ألومنيوم مزدوجة بسعة 1,110 لتر (680 + 430)، وخزان AdBlue 120 لتر.",
     "line_en": "Fuel / AdBlue tanks: Dual aluminium fuel tanks, 1,110 L total (680 + 430 L); AdBlue tank 120 L.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    },
    {
     "id": "actros-l-1851-dims",
     "category": "dimensions",
     "label_en": "Dimensions",
     "label_ar": "الأبعاد",
     "label_de": "Abmessungen",
     "text_ar": "قاعدة العجلات 3700 مم، العرض 2500 مم، الارتفاع (فارغة) 3981 مم، ارتفاع الرحى 1210 مم.",
     "text_en": "Wheelbase 3,700 mm; width 2,500 mm; height (unladen) 3,981 mm; fifth-wheel height 1,210 mm.",
     "line_ar": "الأبعاد: قاعدة العجلات 3700 مم، العرض 2500 مم، الارتفاع (فارغة) 3981 مم، ارتفاع الرحى 1210 مم.",
     "line_en": "Dimensions: Wheelbase 3,700 mm; width 2,500 mm; height (unladen) 3,981 mm; fifth-wheel height 1,210 mm.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    },
    {
     "id": "actros-l-1851-weights",
     "category": "weights",
     "label_en": "Permissible weights",
     "label_ar": "الأوزان المسموحة",
     "label_de": "Zulässige Gewichte",
     "text_ar": "الوزن الإجمالي المسموح 18,000 كجم (7,500 أمامي / 11,500 خلفي)، ووزن القطار 40,000 كجم.",
     "text_en": "Permissible gross vehicle weight 18,000 kg (7,500 front / 11,500 rear); gross combination weight 40,000 kg.",
     "line_ar": "الأوزان المسموحة: الوزن الإجمالي المسموح 18,000 كجم (7,500 أمامي / 11,500 خلفي)، ووزن القطار 40,000 كجم.",
     "line_en": "Permissible weights: Permissible gross vehicle weight 18,000 kg (7,500 front / 11,500 rear); gross combination weight 40,000 kg.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    },
    {
     "id": "actros-l-1851-fifthwheel",
     "category": "chassis",
     "label_en": "Fifth wheel",
     "label_ar": "الرحى",
     "label_de": "Sattelkupplung",
     "text_ar": "رحى JOST JSK 42 بارتفاع 185 مم.",
     "text_en": "JOST JSK 42 fifth wheel, 185 mm high.",
     "line_ar": "الرحى: رحى JOST JSK 42 بارتفاع 185 مم.",
     "line_en": "Fifth wheel: JOST JSK 42 fifth wheel, 185 mm high.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    },
    {
     "id": "actros-l-1851-safety",
     "category": "safety",
     "label_en": "Driver assistance & safety",
     "label_ar": "أنظمة الأمان",
     "label_de": "Assistenzsysteme",
     "text_ar": "مساعد الفرملة النشط ABA 5، مساعد البقاء في المسار LDWS، ESP، كشف الإرهاق، تحكم بالمسافة، تحكم تنبؤي بمجموعة نقل الحركة PPC، مراقبة ضغط الإطارات، قفل تفاضلي.",
     "text_en": "Active Brake Assist 5 (ABA 5), lane-departure warning (LDWS), ESP stability control, fatigue detection, distance control, Predictive Powertrain Control (PPC), tyre-pressure monitoring, differential lock.",
     "line_ar": "أنظمة الأمان: مساعد الفرملة النشط ABA 5، مساعد البقاء في المسار LDWS، ESP، كشف الإرهاق، تحكم بالمسافة، تحكم تنبؤي بمجموعة نقل الحركة PPC، مراقبة ضغط الإطارات، قفل تفاضلي.",
     "line_en": "Driver assistance & safety: Active Brake Assist 5 (ABA 5), lane-departure warning (LDWS), ESP stability control, fatigue detection, distance control, Predictive Powertrain Control (PPC), tyre-pressure monitoring, differential lock.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    },
    {
     "id": "actros-l-1851-comfort",
     "category": "cab",
     "label_en": "Cab equipment",
     "label_ar": "تجهيزات الكابينة",
     "label_de": "Kabinenausstattung",
     "text_ar": "لوحة عدادات رقمية 30.5 سم وشاشة لمس 26 سم (Multimedia Cockpit)، تكييف مع تكييف وقوف، سخان مساعد مائي، فتحة سقف كهربائية زجاجية، ثلاجة، مقعد سائق معلّق مع تدفئة وتدليك.",
     "text_en": "Multimedia Cockpit (30.5 cm instrument display, 26 cm touch screen), air conditioning with parking climate control, auxiliary water heater, electric glass sunroof, refrigerator, air-suspended driver seat with heating and massage.",
     "line_ar": "تجهيزات الكابينة: لوحة عدادات رقمية 30.5 سم وشاشة لمس 26 سم (Multimedia Cockpit)، تكييف مع تكييف وقوف، سخان مساعد مائي، فتحة سقف كهربائية زجاجية، ثلاجة، مقعد سائق معلّق مع تدفئة وتدليك.",
     "line_en": "Cab equipment: Multimedia Cockpit (30.5 cm instrument display, 26 cm touch screen), air conditioning with parking climate control, auxiliary water heater, electric glass sunroof, refrigerator, air-suspended driver seat with heating and massage.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    }
   ]
  },
  {
   "modelKey": "actros-l-1848",
   "name": "Mercedes-Benz Actros L 1848 LS 4x2 (MP5)",
   "appliesToPresetKeys": [
    "mp5-1848"
   ],
   "appliesToTruckModels": [
    "Mercedes-Benz Actros 1848"
   ],
   "sourceMarket": "Türkiye (Mercedes-Benz Türk, official)",
   "coverage": "verified",
   "sources": [
    {
     "title": "Mercedes-Benz Türk – Actros L tractor technical & equipment brochure (1848/1851/1853 LS 4x2), Oct 2023",
     "url": "https://stcorpwebblobprod.blob.core.windows.net/pcorpblob/actroslcekicibrosur184818511853ls2023ekim_2023-10-1620231016T062931752.pdf"
    }
   ],
   "optionalSpecs": [
    {
     "id": "actros-l-1848-engine",
     "category": "engine",
     "label_en": "Engine",
     "label_ar": "الماكينة",
     "label_de": "Motor",
     "text_ar": "محرك OM 471 الجيل الثالث، 6 أسطوانات على شكل I، سعة 12.8 لتر (12,809 سم³).",
     "text_en": "OM 471 (3rd generation) in-line 6-cylinder diesel, 12.8 L (12,809 cc).",
     "line_ar": "الماكينة: محرك OM 471 الجيل الثالث، 6 أسطوانات على شكل I، سعة 12.8 لتر (12,809 سم³).",
     "line_en": "Engine: OM 471 (3rd generation) in-line 6-cylinder diesel, 12.8 L (12,809 cc).",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "actros-l-1848-power",
     "category": "engine",
     "label_en": "Power / torque",
     "label_ar": "القدرة وعزم الدوران",
     "label_de": "Leistung / Drehmoment",
     "text_ar": "350 كيلوواط (476 حصان) عند 1600 د/د، وعزم 2300 نيوتن.متر عند 1100 د/د.",
     "text_en": "350 kW (476 PS) at 1,600 rpm; max. torque 2,300 Nm at 1,100 rpm.",
     "line_ar": "القدرة وعزم الدوران: 350 كيلوواط (476 حصان) عند 1600 د/د، وعزم 2300 نيوتن.متر عند 1100 د/د.",
     "line_en": "Power / torque: 350 kW (476 PS) at 1,600 rpm; max. torque 2,300 Nm at 1,100 rpm.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "actros-l-1848-gearbox",
     "category": "transmission",
     "label_en": "Gearbox",
     "label_ar": "علبة التروس",
     "label_de": "Getriebe",
     "text_ar": "باور شفت G 281-12 أوتوماتيكي، 12 سرعة أمامية + 4 خلفية، قابض (كلتش) بقرص واحد جاف 430 مم.",
     "text_en": "PowerShift Advanced G 281-12 automated gearbox, 12 forward + 4 reverse; single dry-plate clutch, 430 mm.",
     "line_ar": "علبة التروس: باور شفت G 281-12 أوتوماتيكي، 12 سرعة أمامية + 4 خلفية، قابض (كلتش) بقرص واحد جاف 430 مم.",
     "line_en": "Gearbox: PowerShift Advanced G 281-12 automated gearbox, 12 forward + 4 reverse; single dry-plate clutch, 430 mm.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "actros-l-1848-axles",
     "category": "chassis",
     "label_en": "Axles & suspension",
     "label_ar": "المحاور والتعليق",
     "label_de": "Achsen & Federung",
     "text_ar": "محور أمامي 7.5 طن (نوابض ورقية بشريحتين)، محور خلفي هيبويد 13 طن، تعليق هوائي للمحور الخلفي.",
     "text_en": "Front axle 7.5 t (2-leaf springs); rear hypoid axle 13.0 t, crown wheel 440 mm; air suspension on rear axle.",
     "line_ar": "المحاور والتعليق: محور أمامي 7.5 طن (نوابض ورقية بشريحتين)، محور خلفي هيبويد 13 طن، تعليق هوائي للمحور الخلفي.",
     "line_en": "Axles & suspension: Front axle 7.5 t (2-leaf springs); rear hypoid axle 13.0 t, crown wheel 440 mm; air suspension on rear axle.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "actros-l-1848-brakes",
     "category": "brakes",
     "label_en": "Brakes",
     "label_ar": "المكابح",
     "label_de": "Bremsen",
     "text_ar": "أقراص على المحورين الأمامي والخلفي، نظام EBS مع ABS وASR، فرامل محرك Powerbrake بقدرة 380 كيلوواط.",
     "text_en": "Disc brakes front and rear; EBS with ABS and ASR; Powerbrake engine brake 380 kW.",
     "line_ar": "المكابح: أقراص على المحورين الأمامي والخلفي، نظام EBS مع ABS وASR، فرامل محرك Powerbrake بقدرة 380 كيلوواط.",
     "line_en": "Brakes: Disc brakes front and rear; EBS with ABS and ASR; Powerbrake engine brake 380 kW.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "actros-l-1848-cab",
     "category": "cab",
     "label_en": "Cab",
     "label_ar": "الكابينة",
     "label_de": "Fahrerhaus",
     "text_ar": "كابينة StreamSpace بسريرين، عرض 2.5 م، أرضية مسطحة.",
     "text_en": "StreamSpace double-bunk cab, 2.5 m wide, flat floor.",
     "line_ar": "الكابينة: كابينة StreamSpace بسريرين، عرض 2.5 م، أرضية مسطحة.",
     "line_en": "Cab: StreamSpace double-bunk cab, 2.5 m wide, flat floor.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    },
    {
     "id": "actros-l-1848-fuel",
     "category": "fuel",
     "label_en": "Fuel / AdBlue tanks",
     "label_ar": "خزانات الوقود",
     "label_de": "Tanks",
     "text_ar": "خزانات وقود ألومنيوم مزدوجة بسعة 1,000 لتر (570 + 430)، وخزان AdBlue 100 لتر.",
     "text_en": "Dual aluminium fuel tanks, 1,000 L total (570 + 430 L); AdBlue tank 100 L.",
     "line_ar": "خزانات الوقود: خزانات وقود ألومنيوم مزدوجة بسعة 1,000 لتر (570 + 430)، وخزان AdBlue 100 لتر.",
     "line_en": "Fuel / AdBlue tanks: Dual aluminium fuel tanks, 1,000 L total (570 + 430 L); AdBlue tank 100 L.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    },
    {
     "id": "actros-l-1848-dims",
     "category": "dimensions",
     "label_en": "Dimensions",
     "label_ar": "الأبعاد",
     "label_de": "Abmessungen",
     "text_ar": "قاعدة العجلات 3700 مم، العرض 2500 مم، الارتفاع (فارغة) 3981 مم.",
     "text_en": "Wheelbase 3,700 mm; width 2,500 mm; height (unladen) 3,981 mm.",
     "line_ar": "الأبعاد: قاعدة العجلات 3700 مم، العرض 2500 مم، الارتفاع (فارغة) 3981 مم.",
     "line_en": "Dimensions: Wheelbase 3,700 mm; width 2,500 mm; height (unladen) 3,981 mm.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    },
    {
     "id": "actros-l-1848-weights",
     "category": "weights",
     "label_en": "Permissible weights",
     "label_ar": "الأوزان المسموحة",
     "label_de": "Zulässige Gewichte",
     "text_ar": "الوزن الإجمالي المسموح 18,000 كجم (7,500 أمامي / 11,500 خلفي)، ووزن القطار 40,000 كجم.",
     "text_en": "Permissible gross vehicle weight 18,000 kg (7,500 front / 11,500 rear); gross combination weight 40,000 kg.",
     "line_ar": "الأوزان المسموحة: الوزن الإجمالي المسموح 18,000 كجم (7,500 أمامي / 11,500 خلفي)، ووزن القطار 40,000 كجم.",
     "line_en": "Permissible weights: Permissible gross vehicle weight 18,000 kg (7,500 front / 11,500 rear); gross combination weight 40,000 kg.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    },
    {
     "id": "actros-l-1848-safety",
     "category": "safety",
     "label_en": "Driver assistance & safety",
     "label_ar": "أنظمة الأمان",
     "label_de": "Assistenzsysteme",
     "text_ar": "مساعد الفرملة النشط ABA 5، مساعد البقاء في المسار LDWS، ESP، كشف الإرهاق، تحكم بالمسافة، تحكم تنبؤي بمجموعة نقل الحركة PPC، قفل تفاضلي.",
     "text_en": "Active Brake Assist 5 (ABA 5), lane-departure warning (LDWS), ESP stability control, fatigue detection, distance control, Predictive Powertrain Control (PPC), differential lock.",
     "line_ar": "أنظمة الأمان: مساعد الفرملة النشط ABA 5، مساعد البقاء في المسار LDWS، ESP، كشف الإرهاق، تحكم بالمسافة، تحكم تنبؤي بمجموعة نقل الحركة PPC، قفل تفاضلي.",
     "line_en": "Driver assistance & safety: Active Brake Assist 5 (ABA 5), lane-departure warning (LDWS), ESP stability control, fatigue detection, distance control, Predictive Powertrain Control (PPC), differential lock.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    }
   ]
  },
  {
   "modelKey": "actros-l-1845",
   "name": "Mercedes-Benz Actros L 1845 LS 4x2 (MP5)",
   "appliesToPresetKeys": [
    "mp5-1845"
   ],
   "appliesToTruckModels": [
    "Mercedes-Benz Actros 1845"
   ],
   "sourceMarket": "North Macedonia (Mercedes-Benz official data sheet, sample vehicle)",
   "coverage": "verified",
   "sources": [
    {
     "title": "Mercedes-Benz North Macedonia – Technical data Actros L 1845 LS 4x2 (data sheet, 2024)",
     "url": "https://www.mercedes-benz.com.mk/vans/wp-content/uploads/2024/06/Technical-DATA-Actros-L-1845LS.pdf"
    }
   ],
   "optionalSpecs": [
    {
     "id": "actros-l-1845-engine",
     "category": "engine",
     "label_en": "Engine",
     "label_ar": "الماكينة",
     "label_de": "Motor",
     "text_ar": "محرك OM 471 بـ 6 أسطوانات على شكل I، سعة 12.8 لتر.",
     "text_en": "OM 471 in-line 6-cylinder diesel, 12.8 L.",
     "line_ar": "الماكينة: محرك OM 471 بـ 6 أسطوانات على شكل I، سعة 12.8 لتر.",
     "line_en": "Engine: OM 471 in-line 6-cylinder diesel, 12.8 L.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "actros-l-1845-power",
     "category": "engine",
     "label_en": "Power / torque",
     "label_ar": "القدرة وعزم الدوران",
     "label_de": "Leistung / Drehmoment",
     "text_ar": "330 كيلوواط (449 حصان)، وعزم 2200 نيوتن.متر.",
     "text_en": "330 kW (449 hp); max. torque 2,200 Nm.",
     "line_ar": "القدرة وعزم الدوران: 330 كيلوواط (449 حصان)، وعزم 2200 نيوتن.متر.",
     "line_en": "Power / torque: 330 kW (449 hp); max. torque 2,200 Nm.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "actros-l-1845-gearbox",
     "category": "transmission",
     "label_en": "Gearbox",
     "label_ar": "علبة التروس",
     "label_de": "Getriebe",
     "text_ar": "علبة G 211-12 أوتوماتيكية، 12 سرعة، قابض (كلتش) بقرص واحد جاف.",
     "text_en": "G 211-12 automated gearbox, 12 speeds; single dry-plate clutch.",
     "line_ar": "علبة التروس: علبة G 211-12 أوتوماتيكية، 12 سرعة، قابض (كلتش) بقرص واحد جاف.",
     "line_en": "Gearbox: G 211-12 automated gearbox, 12 speeds; single dry-plate clutch.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "actros-l-1845-axles",
     "category": "chassis",
     "label_en": "Axles & suspension",
     "label_ar": "المحاور والتعليق",
     "label_de": "Achsen & Federung",
     "text_ar": "محور أمامي 8.0 طن (نوابض ورقية بشريحتين)، محور خلفي هيبويد 13.0 طن، تعليق هوائي للمحور الخلفي.",
     "text_en": "Front axle 8.0 t (2-leaf springs); rear hypoid axle 13.0 t, crown wheel 440; air suspension on rear axle.",
     "line_ar": "المحاور والتعليق: محور أمامي 8.0 طن (نوابض ورقية بشريحتين)، محور خلفي هيبويد 13.0 طن، تعليق هوائي للمحور الخلفي.",
     "line_en": "Axles & suspension: Front axle 8.0 t (2-leaf springs); rear hypoid axle 13.0 t, crown wheel 440; air suspension on rear axle.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    },
    {
     "id": "actros-l-1845-brakes",
     "category": "brakes",
     "label_en": "Brakes",
     "label_ar": "المكابح",
     "label_de": "Bremsen",
     "text_ar": "أقراص على المحورين الأمامي والخلفي، نظام EBS مع ABS وASR، فرامل محرك عالية الأداء (High Performance Engine Brake).",
     "text_en": "Disc brakes front and rear; electronic braking system with ABS and ASR; High Performance Engine Brake.",
     "line_ar": "المكابح: أقراص على المحورين الأمامي والخلفي، نظام EBS مع ABS وASR، فرامل محرك عالية الأداء (High Performance Engine Brake).",
     "line_en": "Brakes: Disc brakes front and rear; electronic braking system with ABS and ASR; High Performance Engine Brake.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "actros-l-1845-cab",
     "category": "cab",
     "label_en": "Cab",
     "label_ar": "الكابينة",
     "label_de": "Fahrerhaus",
     "text_ar": "كابينة L-cab BigSpace، عرض 2.5 م، أرضية مسطحة.",
     "text_en": "L-cab BigSpace, 2.50 m wide, level floor.",
     "line_ar": "الكابينة: كابينة L-cab BigSpace، عرض 2.5 م، أرضية مسطحة.",
     "line_en": "Cab: L-cab BigSpace, 2.50 m wide, level floor.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    },
    {
     "id": "actros-l-1845-fuel",
     "category": "fuel",
     "label_en": "Fuel / AdBlue tanks",
     "label_ar": "خزانات الوقود",
     "label_de": "Tanks",
     "text_ar": "خزان وقود ألومنيوم 850 لتر + AdBlue 120 لتر.",
     "text_en": "Aluminium fuel tank 850 L + 120 L AdBlue.",
     "line_ar": "خزانات الوقود: خزان وقود ألومنيوم 850 لتر + AdBlue 120 لتر.",
     "line_en": "Fuel / AdBlue tanks: Aluminium fuel tank 850 L + 120 L AdBlue.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    },
    {
     "id": "actros-l-1845-dims",
     "category": "dimensions",
     "label_en": "Wheelbase",
     "label_ar": "قاعدة العجلات",
     "label_de": "Radstand",
     "text_ar": "قاعدة العجلات 3850 مم.",
     "text_en": "Wheelbase 3,850 mm.",
     "line_ar": "قاعدة العجلات: قاعدة العجلات 3850 مم.",
     "line_en": "Wheelbase: Wheelbase 3,850 mm.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    },
    {
     "id": "actros-l-1845-weights",
     "category": "weights",
     "label_en": "Permissible weights",
     "label_ar": "الأوزان المسموحة",
     "label_de": "Zulässige Gewichte",
     "text_ar": "الوزن الإجمالي المسموح 18,000 كجم (8,000 أمامي / 11,500 خلفي)، ووزن القطار 44,000 كجم.",
     "text_en": "Technically permissible gross weight 18,000 kg (8,000 front / 11,500 rear); gross combination weight 44,000 kg.",
     "line_ar": "الأوزان المسموحة: الوزن الإجمالي المسموح 18,000 كجم (8,000 أمامي / 11,500 خلفي)، ووزن القطار 44,000 كجم.",
     "line_en": "Permissible weights: Technically permissible gross weight 18,000 kg (8,000 front / 11,500 rear); gross combination weight 44,000 kg.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    },
    {
     "id": "actros-l-1845-battery",
     "category": "chassis",
     "label_en": "Batteries",
     "label_ar": "البطاريات",
     "label_de": "Batterien",
     "text_ar": "بطاريتان 12 فولت / 220 أمبير ساعة.",
     "text_en": "2 × 12 V / 220 Ah batteries.",
     "line_ar": "البطاريات: بطاريتان 12 فولت / 220 أمبير ساعة.",
     "line_en": "Batteries: 2 × 12 V / 220 Ah batteries.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    }
   ]
  },
  {
   "modelKey": "actros-1845-mp4",
   "name": "Mercedes-Benz Actros 1845 LS 4x2 (MP4 cab family)",
   "appliesToPresetKeys": [
    "mp4-1845"
   ],
   "appliesToTruckModels": [
    "Mercedes-Benz Actros MP4",
    "MP4 ACTROS"
   ],
   "sourceMarket": "Türkiye (Mercedes-Benz Türk, official; Actros with ClassicSpace/StreamSpace 2.3 m cab)",
   "coverage": "verified",
   "sources": [
    {
     "title": "Mercedes-Benz Türk – Actros tractor 1842/1845 LS 4x2 technical & equipment brochure, Oct 2023",
     "url": "https://stcorpwebblobprod.blob.core.windows.net/pcorpblob/actroscekici184245lsteknikbrosur2023ekimweb_2023-10-1720231017T070657525.pdf"
    }
   ],
   "optionalSpecs": [
    {
     "id": "actros-1845-mp4-engine",
     "category": "engine",
     "label_en": "Engine",
     "label_ar": "الماكينة",
     "label_de": "Motor",
     "text_ar": "محرك OM 471 الجيل الثالث، 6 أسطوانات على شكل I، سعة 12.8 لتر (12,809 سم³).",
     "text_en": "OM 471 (3rd generation) in-line 6-cylinder diesel, 12.8 L (12,809 cc).",
     "line_ar": "الماكينة: محرك OM 471 الجيل الثالث، 6 أسطوانات على شكل I، سعة 12.8 لتر (12,809 سم³).",
     "line_en": "Engine: OM 471 (3rd generation) in-line 6-cylinder diesel, 12.8 L (12,809 cc).",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "actros-1845-mp4-power",
     "category": "engine",
     "label_en": "Power / torque",
     "label_ar": "القدرة وعزم الدوران",
     "label_de": "Leistung / Drehmoment",
     "text_ar": "330 كيلوواط (449 حصان) عند 1600 د/د، وعزم 2200 نيوتن.متر عند 1100 د/د.",
     "text_en": "330 kW (449 PS) at 1,600 rpm; max. torque 2,200 Nm at 1,100 rpm.",
     "line_ar": "القدرة وعزم الدوران: 330 كيلوواط (449 حصان) عند 1600 د/د، وعزم 2200 نيوتن.متر عند 1100 د/د.",
     "line_en": "Power / torque: 330 kW (449 PS) at 1,600 rpm; max. torque 2,200 Nm at 1,100 rpm.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "actros-1845-mp4-gearbox",
     "category": "transmission",
     "label_en": "Gearbox",
     "label_ar": "علبة التروس",
     "label_de": "Getriebe",
     "text_ar": "باور شفت G 211-12، 12 سرعة أمامية + 4 خلفية، قابض (كلتش) بقرص واحد جاف 430 مم.",
     "text_en": "PowerShift Advanced G 211-12, 12 forward + 4 reverse; single dry-plate clutch, 430 mm.",
     "line_ar": "علبة التروس: باور شفت G 211-12، 12 سرعة أمامية + 4 خلفية، قابض (كلتش) بقرص واحد جاف 430 مم.",
     "line_en": "Gearbox: PowerShift Advanced G 211-12, 12 forward + 4 reverse; single dry-plate clutch, 430 mm.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "actros-1845-mp4-axles",
     "category": "chassis",
     "label_en": "Axles & suspension",
     "label_ar": "المحاور والتعليق",
     "label_de": "Achsen & Federung",
     "text_ar": "محور أمامي 7.5 طن (نوابض ورقية بشريحتين)، محور خلفي هيبويد 13 طن، تعليق هوائي للمحور الخلفي، مثبّت جانبي أمامي.",
     "text_en": "Front axle 7.5 t (2-leaf springs); rear hypoid axle 13.0 t, crown wheel 440 mm; air suspension on rear axle; front stabiliser.",
     "line_ar": "المحاور والتعليق: محور أمامي 7.5 طن (نوابض ورقية بشريحتين)، محور خلفي هيبويد 13 طن، تعليق هوائي للمحور الخلفي، مثبّت جانبي أمامي.",
     "line_en": "Axles & suspension: Front axle 7.5 t (2-leaf springs); rear hypoid axle 13.0 t, crown wheel 440 mm; air suspension on rear axle; front stabiliser.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "actros-1845-mp4-brakes",
     "category": "brakes",
     "label_en": "Brakes",
     "label_ar": "المكابح",
     "label_de": "Bremsen",
     "text_ar": "أقراص على المحورين الأمامي والخلفي، نظام EBS مع ABS وASR، فرامل محرك Powerbrake بقدرة 380 كيلوواط، فرملة انتظار إلكترونية مع HOLD.",
     "text_en": "Disc brakes front and rear; EBS with ABS and ASR; Powerbrake engine brake 380 kW; electronic parking brake with HOLD function.",
     "line_ar": "المكابح: أقراص على المحورين الأمامي والخلفي، نظام EBS مع ABS وASR، فرامل محرك Powerbrake بقدرة 380 كيلوواط، فرملة انتظار إلكترونية مع HOLD.",
     "line_en": "Brakes: Disc brakes front and rear; EBS with ABS and ASR; Powerbrake engine brake 380 kW; electronic parking brake with HOLD function.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "actros-1845-mp4-cab",
     "category": "cab",
     "label_en": "Cab",
     "label_ar": "الكابينة",
     "label_de": "Fahrerhaus",
     "text_ar": "كابينة StreamSpace بسريرين، عرض 2.3 م، نفق المحرك 170 مم.",
     "text_en": "StreamSpace double-bunk cab, 2.3 m wide, 170 mm engine tunnel.",
     "line_ar": "الكابينة: كابينة StreamSpace بسريرين، عرض 2.3 م، نفق المحرك 170 مم.",
     "line_en": "Cab: StreamSpace double-bunk cab, 2.3 m wide, 170 mm engine tunnel.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    },
    {
     "id": "actros-1845-mp4-fuel",
     "category": "fuel",
     "label_en": "Fuel / AdBlue tanks",
     "label_ar": "خزانات الوقود",
     "label_de": "Tanks",
     "text_ar": "خزان وقود ألومنيوم 570 لتر + AdBlue 60 لتر.",
     "text_en": "Aluminium fuel tank 570 L + 60 L AdBlue.",
     "line_ar": "خزانات الوقود: خزان وقود ألومنيوم 570 لتر + AdBlue 60 لتر.",
     "line_en": "Fuel / AdBlue tanks: Aluminium fuel tank 570 L + 60 L AdBlue.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    },
    {
     "id": "actros-1845-mp4-weights",
     "category": "weights",
     "label_en": "Permissible weights",
     "label_ar": "الأوزان المسموحة",
     "label_de": "Zulässige Gewichte",
     "text_ar": "الوزن الإجمالي المسموح 18,000 كجم (7,100 أمامي / 11,500 خلفي)، ووزن القطار 40,000 كجم.",
     "text_en": "Permissible gross vehicle weight 18,000 kg (7,100 front / 11,500 rear); gross combination weight 40,000 kg.",
     "line_ar": "الأوزان المسموحة: الوزن الإجمالي المسموح 18,000 كجم (7,100 أمامي / 11,500 خلفي)، ووزن القطار 40,000 كجم.",
     "line_en": "Permissible weights: Permissible gross vehicle weight 18,000 kg (7,100 front / 11,500 rear); gross combination weight 40,000 kg.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    },
    {
     "id": "actros-1845-mp4-safety",
     "category": "safety",
     "label_en": "Driver assistance & safety",
     "label_ar": "أنظمة الأمان",
     "label_de": "Assistenzsysteme",
     "text_ar": "مساعد الفرملة النشط ABA 5، مساعد البقاء في المسار LDWS، ESP، كشف الإرهاق، قفل تفاضلي.",
     "text_en": "Active Brake Assist 5 (ABA 5), lane-departure warning (LDWS), ESP stability control, fatigue detection, differential lock.",
     "line_ar": "أنظمة الأمان: مساعد الفرملة النشط ABA 5، مساعد البقاء في المسار LDWS، ESP، كشف الإرهاق، قفل تفاضلي.",
     "line_en": "Driver assistance & safety: Active Brake Assist 5 (ABA 5), lane-departure warning (LDWS), ESP stability control, fatigue detection, differential lock.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    }
   ]
  },
  {
   "modelKey": "actros-1851-mp4",
   "name": "Mercedes-Benz Actros 1851 (MP4) – engine rating only",
   "appliesToPresetKeys": [
    "mp4-1851"
   ],
   "appliesToTruckModels": [],
   "sourceMarket": "Türkiye (OM 471 rating from Actros L 1851 sheet)",
   "coverage": "partial-engine-only",
   "note": "No official MP4-specific 1851 sheet found; only the type-defining OM 471 rating (1851 = 375 kW) is offered. Chassis/cab items pending.",
   "sources": [
    {
     "title": "Mercedes-Benz Türk – Actros L tractor technical & equipment brochure (1848/1851/1853 LS 4x2), Oct 2023",
     "url": "https://stcorpwebblobprod.blob.core.windows.net/pcorpblob/actroslcekicibrosur184818511853ls2023ekim_2023-10-1620231016T062931752.pdf"
    }
   ],
   "optionalSpecs": [
    {
     "id": "actros-1851-mp4-engine",
     "category": "engine",
     "label_en": "Engine",
     "label_ar": "الماكينة",
     "label_de": "Motor",
     "text_ar": "محرك OM 471 بـ 6 أسطوانات على شكل I، سعة 12.8 لتر.",
     "text_en": "OM 471 in-line 6-cylinder diesel, 12.8 L.",
     "line_ar": "الماكينة: محرك OM 471 بـ 6 أسطوانات على شكل I، سعة 12.8 لتر.",
     "line_en": "Engine: OM 471 in-line 6-cylinder diesel, 12.8 L.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "actros-1851-mp4-power",
     "category": "engine",
     "label_en": "Power / torque",
     "label_ar": "القدرة وعزم الدوران",
     "label_de": "Leistung / Drehmoment",
     "text_ar": "375 كيلوواط (510 حصان)، وعزم 2500 نيوتن.متر.",
     "text_en": "375 kW (510 PS); max. torque 2,500 Nm.",
     "line_ar": "القدرة وعزم الدوران: 375 كيلوواط (510 حصان)، وعزم 2500 نيوتن.متر.",
     "line_en": "Power / torque: 375 kW (510 PS); max. torque 2,500 Nm.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    }
   ]
  },
  {
   "modelKey": "actros-1844-mp3",
   "name": "Mercedes-Benz Actros 1844 LS 4x2 (MP3)",
   "appliesToPresetKeys": [
    "mp3-1844"
   ],
   "appliesToTruckModels": [
    "Mercedes-Benz Actros 1844"
   ],
   "sourceMarket": "UK (Mercedes-Benz UK official sheet, V6 OM 501 LA)",
   "coverage": "verified",
   "note": "Official rating is 435 PS (320 kW); the app preset shows 440 hp.",
   "sources": [
    {
     "title": "Mercedes-Benz UK – Actros 4x2 tractor specification sheet (CV 709, Dec 2011)",
     "url": "https://tools.mercedes-benz.co.uk/current/trucks/specification-sheets/actros/actros-4x2-tractor.pdf"
    }
   ],
   "optionalSpecs": [
    {
     "id": "actros-1844-mp3-engine",
     "category": "engine",
     "label_en": "Engine",
     "label_ar": "الماكينة",
     "label_de": "Motor",
     "text_ar": "محرك OM 501 LA، V6، سعة 11.95 لتر، 4 صمامات لكل أسطوانة، شحن توربيني مع مبرّد هواء.",
     "text_en": "OM 501 LA V6 diesel, 11.95 L, 4 valves per cylinder, turbo-intercooled.",
     "line_ar": "الماكينة: محرك OM 501 LA، V6، سعة 11.95 لتر، 4 صمامات لكل أسطوانة، شحن توربيني مع مبرّد هواء.",
     "line_en": "Engine: OM 501 LA V6 diesel, 11.95 L, 4 valves per cylinder, turbo-intercooled.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "actros-1844-mp3-power",
     "category": "engine",
     "label_en": "Power / torque",
     "label_ar": "القدرة وعزم الدوران",
     "label_de": "Leistung / Drehmoment",
     "text_ar": "320 كيلوواط (435 حصان) عند 1800 د/د، وعزم 2100 نيوتن.متر عند 1080 د/د.",
     "text_en": "320 kW (435 PS) at 1,800 rpm; max. torque 2,100 Nm at 1,080 rpm.",
     "line_ar": "القدرة وعزم الدوران: 320 كيلوواط (435 حصان) عند 1800 د/د، وعزم 2100 نيوتن.متر عند 1080 د/د.",
     "line_en": "Power / torque: 320 kW (435 PS) at 1,800 rpm; max. torque 2,100 Nm at 1,080 rpm.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "actros-1844-mp3-gearbox",
     "category": "transmission",
     "label_en": "Gearbox",
     "label_ar": "علبة التروس",
     "label_de": "Getriebe",
     "text_ar": "باور شفت G 211-12 أوتوماتيكي، 12 سرعة، قابض (كلتش) بقرص واحد جاف 430 مم.",
     "text_en": "Mercedes PowerShift G 211-12 fully automated 12-speed gearbox; single dry-plate clutch, 430 mm.",
     "line_ar": "علبة التروس: باور شفت G 211-12 أوتوماتيكي، 12 سرعة، قابض (كلتش) بقرص واحد جاف 430 مم.",
     "line_en": "Gearbox: Mercedes PowerShift G 211-12 fully automated 12-speed gearbox; single dry-plate clutch, 430 mm.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "actros-1844-mp3-axles",
     "category": "chassis",
     "label_en": "Axles & suspension",
     "label_ar": "المحاور والتعليق",
     "label_de": "Achsen & Federung",
     "text_ar": "محور أمامي I-beam، محور خلفي بتخفيض مفرد مع قفل تفاضلي، نوابض ورقية بارابوليك أمامية، تعليق هوائي كامل خلفي بتحكم إلكتروني.",
     "text_en": "Front I-beam axle; rear single-reduction axle with cross-axle differential lock; parabolic leaf springs at front; full air suspension at rear with electronic modulation.",
     "line_ar": "المحاور والتعليق: محور أمامي I-beam، محور خلفي بتخفيض مفرد مع قفل تفاضلي، نوابض ورقية بارابوليك أمامية، تعليق هوائي كامل خلفي بتحكم إلكتروني.",
     "line_en": "Axles & suspension: Front I-beam axle; rear single-reduction axle with cross-axle differential lock; parabolic leaf springs at front; full air suspension at rear with electronic modulation.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "actros-1844-mp3-brakes",
     "category": "brakes",
     "label_en": "Brakes",
     "label_ar": "المكابح",
     "label_de": "Bremsen",
     "text_ar": "أقراص أمامية وخلفية، فرامل Telligent كهروهوائية مع ABS وASR وميزة تثبيت المنحدر، فرامل محرك (خانق ثابت + فراشة عادم).",
     "text_en": "Disc brakes front and rear; Telligent electro-pneumatic braking with ABS, ASR and hill-hold; engine brake (constant throttle and exhaust butterfly).",
     "line_ar": "المكابح: أقراص أمامية وخلفية، فرامل Telligent كهروهوائية مع ABS وASR وميزة تثبيت المنحدر، فرامل محرك (خانق ثابت + فراشة عادم).",
     "line_en": "Brakes: Disc brakes front and rear; Telligent electro-pneumatic braking with ABS, ASR and hill-hold; engine brake (constant throttle and exhaust butterfly).",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "actros-1844-mp3-fuel",
     "category": "fuel",
     "label_en": "Fuel / AdBlue tanks",
     "label_ar": "خزانات الوقود",
     "label_de": "Tanks",
     "text_ar": "خزان وقود ألومنيوم 650 لتر + AdBlue 85 لتر (مواصفة V6).",
     "text_en": "Aluminium fuel tank 650 L + 85 L AdBlue (V6 specification).",
     "line_ar": "خزانات الوقود: خزان وقود ألومنيوم 650 لتر + AdBlue 85 لتر (مواصفة V6).",
     "line_en": "Fuel / AdBlue tanks: Aluminium fuel tank 650 L + 85 L AdBlue (V6 specification).",
     "varies_by_vehicle": true,
     "defaultSelected": false
    },
    {
     "id": "actros-1844-mp3-weights",
     "category": "weights",
     "label_en": "Permissible weights",
     "label_ar": "الأوزان المسموحة",
     "label_de": "Zulässige Gewichte",
     "text_ar": "محور أمامي 7,100 كجم، محور خلفي 11,500 كجم، الوزن الإجمالي 18,000 كجم.",
     "text_en": "Plated front axle 7,100 kg, rear axle 11,500 kg, gross vehicle weight 18,000 kg.",
     "line_ar": "الأوزان المسموحة: محور أمامي 7,100 كجم، محور خلفي 11,500 كجم، الوزن الإجمالي 18,000 كجم.",
     "line_en": "Permissible weights: Plated front axle 7,100 kg, rear axle 11,500 kg, gross vehicle weight 18,000 kg.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    },
    {
     "id": "actros-1844-mp3-electrical",
     "category": "chassis",
     "label_en": "Electrical system",
     "label_ar": "النظام الكهربائي",
     "label_de": "Elektrik",
     "text_ar": "نظام 24 فولت، بطاريتان 12 فولت / 220 أمبير ساعة، مولّد 28 فولت / 80 أمبير.",
     "text_en": "24 V system; 2 × 12 V / 220 Ah batteries; 28 V / 80 A alternator.",
     "line_ar": "النظام الكهربائي: نظام 24 فولت، بطاريتان 12 فولت / 220 أمبير ساعة، مولّد 28 فولت / 80 أمبير.",
     "line_en": "Electrical system: 24 V system; 2 × 12 V / 220 Ah batteries; 28 V / 80 A alternator.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    }
   ]
  },
  {
   "modelKey": "axor-1843",
   "name": "Mercedes-Benz Axor 1843 LS 4x2",
   "appliesToPresetKeys": [
    "axor-1843"
   ],
   "appliesToTruckModels": [
    "Mercedes-Benz Axor 1843"
   ],
   "sourceMarket": "UK (Mercedes-Benz UK official sheet)",
   "coverage": "verified",
   "note": "UK sheet lists PowerShift G 211-12 as standard and a manual G 221-9 as option; the app preset says manual – pick the box that matches the truck.",
   "sources": [
    {
     "title": "Mercedes-Benz UK – Axor C 4x2 tractor 1836/1840/1843 LS specification sheet",
     "url": "https://tools.mercedes-benz.co.uk/current/trucks/specification-sheets/axor/axor-c-4x2-tractor.pdf"
    }
   ],
   "optionalSpecs": [
    {
     "id": "axor-1843-engine",
     "category": "engine",
     "label_en": "Engine",
     "label_ar": "الماكينة",
     "label_de": "Motor",
     "text_ar": "محرك OM 457 LA، 6 أسطوانات على شكل I، سعة 11.97 لتر، 4 صمامات لكل أسطوانة، شحن توربيني مع مبرّد هواء.",
     "text_en": "OM 457 LA in-line 6-cylinder diesel, 11.97 L, 4 valves per cylinder, turbo-intercooled.",
     "line_ar": "الماكينة: محرك OM 457 LA، 6 أسطوانات على شكل I، سعة 11.97 لتر، 4 صمامات لكل أسطوانة، شحن توربيني مع مبرّد هواء.",
     "line_en": "Engine: OM 457 LA in-line 6-cylinder diesel, 11.97 L, 4 valves per cylinder, turbo-intercooled.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "axor-1843-power",
     "category": "engine",
     "label_en": "Power / torque",
     "label_ar": "القدرة وعزم الدوران",
     "label_de": "Leistung / Drehmoment",
     "text_ar": "315 كيلوواط (428 حصان) عند 1900 د/د، وعزم 2100 نيوتن.متر عند 1100 د/د.",
     "text_en": "315 kW (428 PS) at 1,900 rpm; max. torque 2100 Nm at 1,100 rpm.",
     "line_ar": "القدرة وعزم الدوران: 315 كيلوواط (428 حصان) عند 1900 د/د، وعزم 2100 نيوتن.متر عند 1100 د/د.",
     "line_en": "Power / torque: 315 kW (428 PS) at 1,900 rpm; max. torque 2100 Nm at 1,100 rpm.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "axor-1843-gearbox-ps",
     "category": "transmission",
     "label_en": "Gearbox (PowerShift)",
     "label_ar": "علبة التروس (باور شفت)",
     "label_de": "Getriebe (PowerShift)",
     "text_ar": "باور شفت G 211-12 نصف أوتوماتيكية، 12 سرعة أمامية، قابض (كلتش) بقرص واحد جاف 430 مم.",
     "text_en": "Mercedes PowerShift G 211-12, 12-speed automated gearbox; single dry-plate clutch, 430 mm.",
     "line_ar": "علبة التروس (باور شفت): باور شفت G 211-12 نصف أوتوماتيكية، 12 سرعة أمامية، قابض (كلتش) بقرص واحد جاف 430 مم.",
     "line_en": "Gearbox (PowerShift): Mercedes PowerShift G 211-12, 12-speed automated gearbox; single dry-plate clutch, 430 mm.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    },
    {
     "id": "axor-1843-gearbox-man",
     "category": "transmission",
     "label_en": "Gearbox (manual, optional)",
     "label_ar": "علبة التروس (يدوية اختيارية)",
     "label_de": "Getriebe (manuell, optional)",
     "text_ar": "علبة عادية G 221-9: 8 سرعات + سرعة زحف (Crawler)، تعشيق هيدروليكي.",
     "text_en": "Optional manual G 221-9: 8-speed synchromesh plus crawler gear, hydraulic gearshift.",
     "line_ar": "علبة التروس (يدوية اختيارية): علبة عادية G 221-9: 8 سرعات + سرعة زحف (Crawler)، تعشيق هيدروليكي.",
     "line_en": "Gearbox (manual, optional): Optional manual G 221-9: 8-speed synchromesh plus crawler gear, hydraulic gearshift.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    },
    {
     "id": "axor-1843-axles",
     "category": "chassis",
     "label_en": "Axles & suspension",
     "label_ar": "المحاور والتعليق",
     "label_de": "Achsen & Federung",
     "text_ar": "محور أمامي I-beam، محور خلفي بتخفيض مفرد مع قفل تفاضلي، نوابض أمامية بارابوليك بشريحتين، تعليق هوائي كامل خلفي بتحكم إلكتروني، مثبّتات جانبية.",
     "text_en": "Front I-beam axle; rear single-reduction axle with cross-axle differential lock; 2-leaf parabolic front springs; full air suspension at rear with electronic modulation; stabilisers.",
     "line_ar": "المحاور والتعليق: محور أمامي I-beam، محور خلفي بتخفيض مفرد مع قفل تفاضلي، نوابض أمامية بارابوليك بشريحتين، تعليق هوائي كامل خلفي بتحكم إلكتروني، مثبّتات جانبية.",
     "line_en": "Axles & suspension: Front I-beam axle; rear single-reduction axle with cross-axle differential lock; 2-leaf parabolic front springs; full air suspension at rear with electronic modulation; stabilisers.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "axor-1843-brakes",
     "category": "brakes",
     "label_en": "Brakes",
     "label_ar": "المكابح",
     "label_de": "Bremsen",
     "text_ar": "أقراص أمامية وخلفية مع ABS، فرامل محرك بمرحلتين (خانق ثابت + فراشة عادم)، وفرامل توربو اختيارية ترفع الكبح من 280 إلى 450 كيلوواط.",
     "text_en": "Disc brakes front and rear with ABS; 2-stage engine brake (constant throttle + exhaust butterfly); optional turbo brake raising braking power from 280 to 450 kW.",
     "line_ar": "المكابح: أقراص أمامية وخلفية مع ABS، فرامل محرك بمرحلتين (خانق ثابت + فراشة عادم)، وفرامل توربو اختيارية ترفع الكبح من 280 إلى 450 كيلوواط.",
     "line_en": "Brakes: Disc brakes front and rear with ABS; 2-stage engine brake (constant throttle + exhaust butterfly); optional turbo brake raising braking power from 280 to 450 kW.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    },
    {
     "id": "axor-1843-fuel",
     "category": "fuel",
     "label_en": "Fuel / AdBlue tanks",
     "label_ar": "خزانات الوقود",
     "label_de": "Tanks",
     "text_ar": "خزان وقود ألومنيوم 450 لتر + AdBlue 95 لتر.",
     "text_en": "Aluminium fuel tank 450 L + 95 L AdBlue.",
     "line_ar": "خزانات الوقود: خزان وقود ألومنيوم 450 لتر + AdBlue 95 لتر.",
     "line_en": "Fuel / AdBlue tanks: Aluminium fuel tank 450 L + 95 L AdBlue.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    },
    {
     "id": "axor-1843-dims",
     "category": "dimensions",
     "label_en": "Wheelbase",
     "label_ar": "قاعدة العجلات",
     "label_de": "Radstand",
     "text_ar": "قاعدة العجلات 3600 مم (3900 مم اختياري).",
     "text_en": "Wheelbase 3,600 mm (3,900 mm optional).",
     "line_ar": "قاعدة العجلات: قاعدة العجلات 3600 مم (3900 مم اختياري).",
     "line_en": "Wheelbase: Wheelbase 3,600 mm (3,900 mm optional).",
     "varies_by_vehicle": true,
     "defaultSelected": false
    },
    {
     "id": "axor-1843-weights",
     "category": "weights",
     "label_en": "Permissible weights",
     "label_ar": "الأوزان المسموحة",
     "label_de": "Zulässige Gewichte",
     "text_ar": "محور أمامي 7,100 كجم، محور خلفي 11,500 كجم، الوزن الإجمالي 18,000 كجم.",
     "text_en": "Plated front axle 7,100 kg, rear axle 11,500 kg, gross vehicle weight 18,000 kg.",
     "line_ar": "الأوزان المسموحة: محور أمامي 7,100 كجم، محور خلفي 11,500 كجم، الوزن الإجمالي 18,000 كجم.",
     "line_en": "Permissible weights: Plated front axle 7,100 kg, rear axle 11,500 kg, gross vehicle weight 18,000 kg.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    },
    {
     "id": "axor-1843-fifthwheel",
     "category": "chassis",
     "label_en": "Fifth wheel",
     "label_ar": "الرحى",
     "label_de": "Sattelkupplung",
     "text_ar": "رحى JOST JSK 36 ثابتة.",
     "text_en": "JOST JSK 36 fixed fifth wheel.",
     "line_ar": "الرحى: رحى JOST JSK 36 ثابتة.",
     "line_en": "Fifth wheel: JOST JSK 36 fixed fifth wheel.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    }
   ]
  },
  {
   "modelKey": "axor-1840",
   "name": "Mercedes-Benz Axor 1840 LS 4x2",
   "appliesToPresetKeys": [],
   "appliesToTruckModels": [
    "Mercedes-Benz Axor 1840"
   ],
   "sourceMarket": "UK (Mercedes-Benz UK official sheet)",
   "coverage": "verified",
   "sources": [
    {
     "title": "Mercedes-Benz UK – Axor C 4x2 tractor 1836/1840/1843 LS specification sheet",
     "url": "https://tools.mercedes-benz.co.uk/current/trucks/specification-sheets/axor/axor-c-4x2-tractor.pdf"
    }
   ],
   "optionalSpecs": [
    {
     "id": "axor-1840-engine",
     "category": "engine",
     "label_en": "Engine",
     "label_ar": "الماكينة",
     "label_de": "Motor",
     "text_ar": "محرك OM 457 LA، 6 أسطوانات على شكل I، سعة 11.97 لتر، 4 صمامات لكل أسطوانة، شحن توربيني مع مبرّد هواء.",
     "text_en": "OM 457 LA in-line 6-cylinder diesel, 11.97 L, 4 valves per cylinder, turbo-intercooled.",
     "line_ar": "الماكينة: محرك OM 457 LA، 6 أسطوانات على شكل I، سعة 11.97 لتر، 4 صمامات لكل أسطوانة، شحن توربيني مع مبرّد هواء.",
     "line_en": "Engine: OM 457 LA in-line 6-cylinder diesel, 11.97 L, 4 valves per cylinder, turbo-intercooled.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "axor-1840-power",
     "category": "engine",
     "label_en": "Power / torque",
     "label_ar": "القدرة وعزم الدوران",
     "label_de": "Leistung / Drehmoment",
     "text_ar": "295 كيلوواط (401 حصان) عند 1900 د/د، وعزم 2000 نيوتن.متر عند 1100 د/د.",
     "text_en": "295 kW (401 PS) at 1,900 rpm; max. torque 2000 Nm at 1,100 rpm.",
     "line_ar": "القدرة وعزم الدوران: 295 كيلوواط (401 حصان) عند 1900 د/د، وعزم 2000 نيوتن.متر عند 1100 د/د.",
     "line_en": "Power / torque: 295 kW (401 PS) at 1,900 rpm; max. torque 2000 Nm at 1,100 rpm.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "axor-1840-gearbox-ps",
     "category": "transmission",
     "label_en": "Gearbox (PowerShift)",
     "label_ar": "علبة التروس (باور شفت)",
     "label_de": "Getriebe (PowerShift)",
     "text_ar": "باور شفت G 211-12 نصف أوتوماتيكية، 12 سرعة أمامية، قابض (كلتش) بقرص واحد جاف 430 مم.",
     "text_en": "Mercedes PowerShift G 211-12, 12-speed automated gearbox; single dry-plate clutch, 430 mm.",
     "line_ar": "علبة التروس (باور شفت): باور شفت G 211-12 نصف أوتوماتيكية، 12 سرعة أمامية، قابض (كلتش) بقرص واحد جاف 430 مم.",
     "line_en": "Gearbox (PowerShift): Mercedes PowerShift G 211-12, 12-speed automated gearbox; single dry-plate clutch, 430 mm.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    },
    {
     "id": "axor-1840-gearbox-man",
     "category": "transmission",
     "label_en": "Gearbox (manual, optional)",
     "label_ar": "علبة التروس (يدوية اختيارية)",
     "label_de": "Getriebe (manuell, optional)",
     "text_ar": "علبة عادية G 221-9: 8 سرعات + سرعة زحف (Crawler)، تعشيق هيدروليكي.",
     "text_en": "Optional manual G 221-9: 8-speed synchromesh plus crawler gear, hydraulic gearshift.",
     "line_ar": "علبة التروس (يدوية اختيارية): علبة عادية G 221-9: 8 سرعات + سرعة زحف (Crawler)، تعشيق هيدروليكي.",
     "line_en": "Gearbox (manual, optional): Optional manual G 221-9: 8-speed synchromesh plus crawler gear, hydraulic gearshift.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    },
    {
     "id": "axor-1840-axles",
     "category": "chassis",
     "label_en": "Axles & suspension",
     "label_ar": "المحاور والتعليق",
     "label_de": "Achsen & Federung",
     "text_ar": "محور أمامي I-beam، محور خلفي بتخفيض مفرد مع قفل تفاضلي، نوابض أمامية بارابوليك بشريحتين، تعليق هوائي كامل خلفي بتحكم إلكتروني، مثبّتات جانبية.",
     "text_en": "Front I-beam axle; rear single-reduction axle with cross-axle differential lock; 2-leaf parabolic front springs; full air suspension at rear with electronic modulation; stabilisers.",
     "line_ar": "المحاور والتعليق: محور أمامي I-beam، محور خلفي بتخفيض مفرد مع قفل تفاضلي، نوابض أمامية بارابوليك بشريحتين، تعليق هوائي كامل خلفي بتحكم إلكتروني، مثبّتات جانبية.",
     "line_en": "Axles & suspension: Front I-beam axle; rear single-reduction axle with cross-axle differential lock; 2-leaf parabolic front springs; full air suspension at rear with electronic modulation; stabilisers.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "axor-1840-brakes",
     "category": "brakes",
     "label_en": "Brakes",
     "label_ar": "المكابح",
     "label_de": "Bremsen",
     "text_ar": "أقراص أمامية وخلفية مع ABS، فرامل محرك بمرحلتين (خانق ثابت + فراشة عادم)، وفرامل توربو اختيارية ترفع الكبح من 280 إلى 450 كيلوواط.",
     "text_en": "Disc brakes front and rear with ABS; 2-stage engine brake (constant throttle + exhaust butterfly); optional turbo brake raising braking power from 280 to 450 kW.",
     "line_ar": "المكابح: أقراص أمامية وخلفية مع ABS، فرامل محرك بمرحلتين (خانق ثابت + فراشة عادم)، وفرامل توربو اختيارية ترفع الكبح من 280 إلى 450 كيلوواط.",
     "line_en": "Brakes: Disc brakes front and rear with ABS; 2-stage engine brake (constant throttle + exhaust butterfly); optional turbo brake raising braking power from 280 to 450 kW.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    },
    {
     "id": "axor-1840-fuel",
     "category": "fuel",
     "label_en": "Fuel / AdBlue tanks",
     "label_ar": "خزانات الوقود",
     "label_de": "Tanks",
     "text_ar": "خزان وقود ألومنيوم 450 لتر + AdBlue 95 لتر.",
     "text_en": "Aluminium fuel tank 450 L + 95 L AdBlue.",
     "line_ar": "خزانات الوقود: خزان وقود ألومنيوم 450 لتر + AdBlue 95 لتر.",
     "line_en": "Fuel / AdBlue tanks: Aluminium fuel tank 450 L + 95 L AdBlue.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    },
    {
     "id": "axor-1840-dims",
     "category": "dimensions",
     "label_en": "Wheelbase",
     "label_ar": "قاعدة العجلات",
     "label_de": "Radstand",
     "text_ar": "قاعدة العجلات 3600 مم (3900 مم اختياري).",
     "text_en": "Wheelbase 3,600 mm (3,900 mm optional).",
     "line_ar": "قاعدة العجلات: قاعدة العجلات 3600 مم (3900 مم اختياري).",
     "line_en": "Wheelbase: Wheelbase 3,600 mm (3,900 mm optional).",
     "varies_by_vehicle": true,
     "defaultSelected": false
    },
    {
     "id": "axor-1840-weights",
     "category": "weights",
     "label_en": "Permissible weights",
     "label_ar": "الأوزان المسموحة",
     "label_de": "Zulässige Gewichte",
     "text_ar": "محور أمامي 7,100 كجم، محور خلفي 11,500 كجم، الوزن الإجمالي 18,000 كجم.",
     "text_en": "Plated front axle 7,100 kg, rear axle 11,500 kg, gross vehicle weight 18,000 kg.",
     "line_ar": "الأوزان المسموحة: محور أمامي 7,100 كجم، محور خلفي 11,500 كجم، الوزن الإجمالي 18,000 كجم.",
     "line_en": "Permissible weights: Plated front axle 7,100 kg, rear axle 11,500 kg, gross vehicle weight 18,000 kg.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    },
    {
     "id": "axor-1840-fifthwheel",
     "category": "chassis",
     "label_en": "Fifth wheel",
     "label_ar": "الرحى",
     "label_de": "Sattelkupplung",
     "text_ar": "رحى JOST JSK 36 ثابتة.",
     "text_en": "JOST JSK 36 fixed fifth wheel.",
     "line_ar": "الرحى: رحى JOST JSK 36 ثابتة.",
     "line_en": "Fifth wheel: JOST JSK 36 fixed fifth wheel.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    }
   ]
  },
  {
   "modelKey": "axor-2540",
   "name": "Mercedes-Benz Axor 2540 LS 6x2 midlift",
   "appliesToPresetKeys": [],
   "appliesToTruckModels": [
    "Mercedes-Benz Axor 2540"
   ],
   "sourceMarket": "UK (Mercedes-Benz UK official sheet)",
   "coverage": "partial",
   "sources": [
    {
     "title": "Mercedes-Benz UK – Axor C 6x2 midlift tractor 2536/2540/2543 LS specification sheet",
     "url": "http://tools.mercedes-benz.co.uk/current/trucks/specification-sheets/axor/axor-c-6x2-tractor-22-5-midlift.pdf"
    }
   ],
   "optionalSpecs": [
    {
     "id": "axor-2540-engine",
     "category": "engine",
     "label_en": "Engine",
     "label_ar": "الماكينة",
     "label_de": "Motor",
     "text_ar": "محرك OM 457 LA، 6 أسطوانات على شكل I، سعة 11.97 لتر، شحن توربيني مع مبرّد هواء.",
     "text_en": "OM 457 LA in-line 6-cylinder diesel, 11.97 L, turbo-intercooled.",
     "line_ar": "الماكينة: محرك OM 457 LA، 6 أسطوانات على شكل I، سعة 11.97 لتر، شحن توربيني مع مبرّد هواء.",
     "line_en": "Engine: OM 457 LA in-line 6-cylinder diesel, 11.97 L, turbo-intercooled.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "axor-2540-power",
     "category": "engine",
     "label_en": "Power / torque",
     "label_ar": "القدرة وعزم الدوران",
     "label_de": "Leistung / Drehmoment",
     "text_ar": "295 كيلوواط (401 حصان) عند 1900 د/د، وعزم 2000 نيوتن.متر عند 1100 د/د.",
     "text_en": "295 kW (401 PS) at 1,900 rpm; max. torque 2,000 Nm at 1,100 rpm.",
     "line_ar": "القدرة وعزم الدوران: 295 كيلوواط (401 حصان) عند 1900 د/د، وعزم 2000 نيوتن.متر عند 1100 د/د.",
     "line_en": "Power / torque: 295 kW (401 PS) at 1,900 rpm; max. torque 2,000 Nm at 1,100 rpm.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "axor-2540-brakes",
     "category": "brakes",
     "label_en": "Brakes",
     "label_ar": "المكابح",
     "label_de": "Bremsen",
     "text_ar": "أقراص أمامية وخلفية مع ABS، فرامل محرك بمرحلتين، وفرامل توربو اختيارية.",
     "text_en": "Disc brakes front and rear with ABS; 2-stage engine brake; optional turbo brake.",
     "line_ar": "المكابح: أقراص أمامية وخلفية مع ABS، فرامل محرك بمرحلتين، وفرامل توربو اختيارية.",
     "line_en": "Brakes: Disc brakes front and rear with ABS; 2-stage engine brake; optional turbo brake.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    },
    {
     "id": "axor-2540-dims",
     "category": "dimensions",
     "label_en": "Wheelbase",
     "label_ar": "قاعدة العجلات",
     "label_de": "Radstand",
     "text_ar": "قاعدة العجلات 3900 مم.",
     "text_en": "Wheelbase 3,900 mm.",
     "line_ar": "قاعدة العجلات: قاعدة العجلات 3900 مم.",
     "line_en": "Wheelbase: Wheelbase 3,900 mm.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    }
   ]
  },
  {
   "modelKey": "actros-2644-mp3",
   "name": "Mercedes-Benz Actros 2644 S 6x4 (MP3)",
   "appliesToPresetKeys": [],
   "appliesToTruckModels": [
    "Mercedes-Benz Actros 2644"
   ],
   "sourceMarket": "UK (Mercedes-Benz UK official sheet)",
   "coverage": "verified",
   "sources": [
    {
     "title": "Mercedes-Benz UK – Actros 6x4 tractor 2644-2655 specification sheet",
     "url": "https://tools.mercedes-benz.co.uk/current/trucks/specification-sheets/actros/actros-6x4-tractor-2644-2655.pdf"
    }
   ],
   "optionalSpecs": [
    {
     "id": "actros-2644-mp3-engine",
     "category": "engine",
     "label_en": "Engine",
     "label_ar": "الماكينة",
     "label_de": "Motor",
     "text_ar": "محرك OM 501 LA، V6، سعة 11.95 لتر، 4 صمامات لكل أسطوانة، شحن توربيني مع مبرّد هواء.",
     "text_en": "OM 501 LA V6 diesel, 11.95 L, 4 valves per cylinder, turbo-intercooled.",
     "line_ar": "الماكينة: محرك OM 501 LA، V6، سعة 11.95 لتر، 4 صمامات لكل أسطوانة، شحن توربيني مع مبرّد هواء.",
     "line_en": "Engine: OM 501 LA V6 diesel, 11.95 L, 4 valves per cylinder, turbo-intercooled.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "actros-2644-mp3-power",
     "category": "engine",
     "label_en": "Power / torque",
     "label_ar": "القدرة وعزم الدوران",
     "label_de": "Leistung / Drehmoment",
     "text_ar": "320 كيلوواط (435 حصان) عند 1800 د/د، وعزم 2100 نيوتن.متر عند 1080 د/د.",
     "text_en": "320 kW (435 PS) at 1,800 rpm; max. torque 2,100 Nm at 1,080 rpm.",
     "line_ar": "القدرة وعزم الدوران: 320 كيلوواط (435 حصان) عند 1800 د/د، وعزم 2100 نيوتن.متر عند 1080 د/د.",
     "line_en": "Power / torque: 320 kW (435 PS) at 1,800 rpm; max. torque 2,100 Nm at 1,080 rpm.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "actros-2644-mp3-brakes",
     "category": "brakes",
     "label_en": "Brakes",
     "label_ar": "المكابح",
     "label_de": "Bremsen",
     "text_ar": "أقراص أمامية وخلفية، فرامل Telligent كهروهوائية مع ABS وASR وميزة تثبيت المنحدر.",
     "text_en": "Disc brakes front and rear; Telligent electro-pneumatic braking with ABS, ASR and hill-hold.",
     "line_ar": "المكابح: أقراص أمامية وخلفية، فرامل Telligent كهروهوائية مع ABS وASR وميزة تثبيت المنحدر.",
     "line_en": "Brakes: Disc brakes front and rear; Telligent electro-pneumatic braking with ABS, ASR and hill-hold.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "actros-2644-mp3-suspension",
     "category": "chassis",
     "label_en": "Suspension",
     "label_ar": "التعليق",
     "label_de": "Federung",
     "text_ar": "نوابض ورقية بارابوليك أمامية مع مثبّت، ومحور خلفي بنابضين (فولاذ) أو تعليق هوائي كامل.",
     "text_en": "Parabolic leaf springs with stabiliser at front; rear two-spring steel bogie or full air suspension.",
     "line_ar": "التعليق: نوابض ورقية بارابوليك أمامية مع مثبّت، ومحور خلفي بنابضين (فولاذ) أو تعليق هوائي كامل.",
     "line_en": "Suspension: Parabolic leaf springs with stabiliser at front; rear two-spring steel bogie or full air suspension.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    },
    {
     "id": "actros-2644-mp3-fuel",
     "category": "fuel",
     "label_en": "Fuel / AdBlue tanks",
     "label_ar": "خزانات الوقود",
     "label_de": "Tanks",
     "text_ar": "خزان وقود ألومنيوم 400 لتر + AdBlue 85 لتر (V6).",
     "text_en": "Aluminium fuel tank 400 L + 85 L AdBlue (V6).",
     "line_ar": "خزانات الوقود: خزان وقود ألومنيوم 400 لتر + AdBlue 85 لتر (V6).",
     "line_en": "Fuel / AdBlue tanks: Aluminium fuel tank 400 L + 85 L AdBlue (V6).",
     "varies_by_vehicle": true,
     "defaultSelected": false
    },
    {
     "id": "actros-2644-mp3-weights",
     "category": "weights",
     "label_en": "Permissible weights",
     "label_ar": "الأوزان المسموحة",
     "label_de": "Zulässige Gewichte",
     "text_ar": "محور أمامي 7,500 كجم، بوجي خلفي 19,000 كجم، الوزن الإجمالي 26,000 كجم.",
     "text_en": "Plated front axle 7,500 kg, rear bogie 19,000 kg, gross vehicle weight 26,000 kg.",
     "line_ar": "الأوزان المسموحة: محور أمامي 7,500 كجم، بوجي خلفي 19,000 كجم، الوزن الإجمالي 26,000 كجم.",
     "line_en": "Permissible weights: Plated front axle 7,500 kg, rear bogie 19,000 kg, gross vehicle weight 26,000 kg.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    },
    {
     "id": "actros-2644-mp3-dims",
     "category": "dimensions",
     "label_en": "Wheelbase",
     "label_ar": "قاعدة العجلات",
     "label_de": "Radstand",
     "text_ar": "قاعدة العجلات 3300 مم.",
     "text_en": "Wheelbase 3,300 mm.",
     "line_ar": "قاعدة العجلات: قاعدة العجلات 3300 مم.",
     "line_en": "Wheelbase: Wheelbase 3,300 mm.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    }
   ]
  },
  {
   "modelKey": "arocs-4145-k",
   "name": "Mercedes-Benz Arocs 4145 K 8x4 (tipper)",
   "appliesToPresetKeys": [],
   "appliesToTruckModels": [
    "Mercedes-Benz Arocs 4145",
    "MB Arocs 4140-K"
   ],
   "sourceMarket": "Türkiye (Mercedes-Benz Türk, official)",
   "coverage": "verified",
   "sources": [
    {
     "title": "Mercedes-Benz Türk – Arocs tipper (Damper) technical & equipment brochure (3345/4045/4145/4148/4851 K), 2026",
     "url": "https://stcorpwebblobprod.blob.core.windows.net/pcorpblob/arocsdamperteknikbrosur2026subat_2026-04-1520260415T082827053.pdf"
    }
   ],
   "optionalSpecs": [
    {
     "id": "arocs-4145-k-engine",
     "category": "engine",
     "label_en": "Engine",
     "label_ar": "الماكينة",
     "label_de": "Motor",
     "text_ar": "محرك OM 471 الجيل الثالث، 6 أسطوانات على شكل I، سعة 12.8 لتر (12,809 سم³).",
     "text_en": "OM 471 (3rd generation) in-line 6-cylinder diesel, 12.8 L (12,809 cc).",
     "line_ar": "الماكينة: محرك OM 471 الجيل الثالث، 6 أسطوانات على شكل I، سعة 12.8 لتر (12,809 سم³).",
     "line_en": "Engine: OM 471 (3rd generation) in-line 6-cylinder diesel, 12.8 L (12,809 cc).",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "arocs-4145-k-power",
     "category": "engine",
     "label_en": "Power / torque",
     "label_ar": "القدرة وعزم الدوران",
     "label_de": "Leistung / Drehmoment",
     "text_ar": "330 كيلوواط (449 حصان) عند 1600 د/د، وعزم 2200 نيوتن.متر عند 1100 د/د.",
     "text_en": "330 kW (449 PS) at 1,600 rpm; max. torque 2,200 Nm at 1,100 rpm.",
     "line_ar": "القدرة وعزم الدوران: 330 كيلوواط (449 حصان) عند 1600 د/د، وعزم 2200 نيوتن.متر عند 1100 د/د.",
     "line_en": "Power / torque: 330 kW (449 PS) at 1,600 rpm; max. torque 2,200 Nm at 1,100 rpm.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "arocs-4145-k-gearbox",
     "category": "transmission",
     "label_en": "Gearbox",
     "label_ar": "علبة التروس",
     "label_de": "Getriebe",
     "text_ar": "باور شفت G 280-16 أوتوماتيكي، 16 سرعة أمامية + 4 خلفية، برنامج قيادة Off-Road، قابض (كلتش) بقرصين جافين 2×400 مم.",
     "text_en": "PowerShift Advanced G 280-16, 16 forward + 4 reverse, Off-Road drive program; twin dry-plate clutch, 2 × 400 mm.",
     "line_ar": "علبة التروس: باور شفت G 280-16 أوتوماتيكي، 16 سرعة أمامية + 4 خلفية، برنامج قيادة Off-Road، قابض (كلتش) بقرصين جافين 2×400 مم.",
     "line_en": "Gearbox: PowerShift Advanced G 280-16, 16 forward + 4 reverse, Off-Road drive program; twin dry-plate clutch, 2 × 400 mm.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "arocs-4145-k-brakes",
     "category": "brakes",
     "label_en": "Engine brake",
     "label_ar": "فرامل المحرك",
     "label_de": "Motorbremse",
     "text_ar": "فرامل محرك Powerbrake بقدرة 425 كيلوواط.",
     "text_en": "Powerbrake engine brake, 425 kW.",
     "line_ar": "فرامل المحرك: فرامل محرك Powerbrake بقدرة 425 كيلوواط.",
     "line_en": "Engine brake: Powerbrake engine brake, 425 kW.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "arocs-4145-k-cab",
     "category": "cab",
     "label_en": "Cab",
     "label_ar": "الكابينة",
     "label_de": "Fahrerhaus",
     "text_ar": "كابينة ClassicSpace قصيرة بدون سرير، عرض 2.3 م.",
     "text_en": "ClassicSpace short day cab (no bunk), 2.3 m wide.",
     "line_ar": "الكابينة: كابينة ClassicSpace قصيرة بدون سرير، عرض 2.3 م.",
     "line_en": "Cab: ClassicSpace short day cab (no bunk), 2.3 m wide.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    },
    {
     "id": "arocs-4145-k-tyres",
     "category": "chassis",
     "label_en": "Tyres / rims",
     "label_ar": "الإطارات والجنوط",
     "label_de": "Reifen / Felgen",
     "text_ar": "إطارات 315/80 R22.5 مع جنوط مخروطية 15° مقاس 9.00×22.5.",
     "text_en": "315/80 R22.5 tyres on 15° tapered 9.00 × 22.5 rims.",
     "line_ar": "الإطارات والجنوط: إطارات 315/80 R22.5 مع جنوط مخروطية 15° مقاس 9.00×22.5.",
     "line_en": "Tyres / rims: 315/80 R22.5 tyres on 15° tapered 9.00 × 22.5 rims.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    },
    {
     "id": "arocs-4145-k-frame",
     "category": "chassis",
     "label_en": "Chassis frame",
     "label_ar": "الشاسيه",
     "label_de": "Fahrgestellrahmen",
     "text_ar": "إطار U عالي المتانة بسماكة 9 مم (فولاذ S600 MC).",
     "text_en": "High-strength U-profile frame, 9 mm thick (S600 MC steel).",
     "line_ar": "الشاسيه: إطار U عالي المتانة بسماكة 9 مم (فولاذ S600 MC).",
     "line_en": "Chassis frame: High-strength U-profile frame, 9 mm thick (S600 MC steel).",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "arocs-4145-k-fuel",
     "category": "fuel",
     "label_en": "Fuel / AdBlue tanks",
     "label_ar": "خزانات الوقود",
     "label_de": "Tanks",
     "text_ar": "خزان وقود فولاذي 290 لتر + AdBlue 25 لتر.",
     "text_en": "Steel fuel tank 290 L + 25 L AdBlue.",
     "line_ar": "خزانات الوقود: خزان وقود فولاذي 290 لتر + AdBlue 25 لتر.",
     "line_en": "Fuel / AdBlue tanks: Steel fuel tank 290 L + 25 L AdBlue.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    }
   ]
  },
  {
   "modelKey": "arocs-4142-k",
   "name": "Mercedes-Benz Arocs 4142 K 8x4 – engine rating only",
   "appliesToPresetKeys": [
    "arocs-4142"
   ],
   "appliesToTruckModels": [
    "Mercedes-Benz Arocs 4142"
   ],
   "sourceMarket": "Türkiye (OM 471 421 PS rating from Actros 1842 sheet)",
   "coverage": "partial-engine-only",
   "note": "No official 4142 K sheet found (only dealer sheets, excluded). The 310 kW OM 471 rating is shown officially for the 1842 type; combine with 4145 K sheet for 8x4 K chassis info once confirmed.",
   "sources": [
    {
     "title": "Mercedes-Benz Türk – Actros tractor 1842/1845 LS 4x2 technical & equipment brochure, Oct 2023",
     "url": "https://stcorpwebblobprod.blob.core.windows.net/pcorpblob/actroscekici184245lsteknikbrosur2023ekimweb_2023-10-1720231017T070657525.pdf"
    }
   ],
   "optionalSpecs": [
    {
     "id": "arocs-4142-k-engine",
     "category": "engine",
     "label_en": "Engine",
     "label_ar": "الماكينة",
     "label_de": "Motor",
     "text_ar": "محرك OM 471 بـ 6 أسطوانات على شكل I، سعة 12.8 لتر.",
     "text_en": "OM 471 in-line 6-cylinder diesel, 12.8 L.",
     "line_ar": "الماكينة: محرك OM 471 بـ 6 أسطوانات على شكل I، سعة 12.8 لتر.",
     "line_en": "Engine: OM 471 in-line 6-cylinder diesel, 12.8 L.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "arocs-4142-k-power",
     "category": "engine",
     "label_en": "Power / torque",
     "label_ar": "القدرة وعزم الدوران",
     "label_de": "Leistung / Drehmoment",
     "text_ar": "310 كيلوواط (421 حصان)، وعزم 2100 نيوتن.متر.",
     "text_en": "310 kW (421 PS); max. torque 2,100 Nm.",
     "line_ar": "القدرة وعزم الدوران: 310 كيلوواط (421 حصان)، وعزم 2100 نيوتن.متر.",
     "line_en": "Power / torque: 310 kW (421 PS); max. torque 2,100 Nm.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    }
   ]
  },
  {
   "modelKey": "atego-918",
   "name": "Mercedes-Benz Atego 918 L 4x2",
   "appliesToPresetKeys": [],
   "appliesToTruckModels": [
    "Mercedes-Benz Atego 918",
    "Atego 918 L"
   ],
   "sourceMarket": "Finland (Mercedes-Benz Trucks Finland data sheet for a specific vehicle)",
   "coverage": "verified-single-vehicle",
   "sources": [
    {
     "title": "Mercedes-Benz Trucks Finland (press/data sheet host) – Atego 918 L 4x2 data sheet",
     "url": "https://mb.cision.com/Public/118/9256585/907403208e21e356.pdf"
    }
   ],
   "optionalSpecs": [
    {
     "id": "atego-918-engine",
     "category": "engine",
     "label_en": "Engine",
     "label_ar": "الماكينة",
     "label_de": "Motor",
     "text_ar": "محرك OM 904 LA، 4 أسطوانات، سعة 4.25 لتر، شحن توربيني.",
     "text_en": "OM 904 LA 4-cylinder turbo diesel, 4.25 L.",
     "line_ar": "الماكينة: محرك OM 904 LA، 4 أسطوانات، سعة 4.25 لتر، شحن توربيني.",
     "line_en": "Engine: OM 904 LA 4-cylinder turbo diesel, 4.25 L.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "atego-918-power",
     "category": "engine",
     "label_en": "Power / torque",
     "label_ar": "القدرة وعزم الدوران",
     "label_de": "Leistung / Drehmoment",
     "text_ar": "130 كيلوواط (177 حصان) عند 2200 د/د، وعزم 675 نيوتن.متر عند 1200-1600 د/د.",
     "text_en": "130 kW (177 hp) at 2,200 rpm; max. torque 675 Nm at 1,200–1,600 rpm.",
     "line_ar": "القدرة وعزم الدوران: 130 كيلوواط (177 حصان) عند 2200 د/د، وعزم 675 نيوتن.متر عند 1200-1600 د/د.",
     "line_en": "Power / torque: 130 kW (177 hp) at 2,200 rpm; max. torque 675 Nm at 1,200–1,600 rpm.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "atego-918-gearbox",
     "category": "transmission",
     "label_en": "Gearbox",
     "label_ar": "علبة التروس",
     "label_de": "Getriebe",
     "text_ar": "علبة G 56-6، 6 سرعات.",
     "text_en": "G 56-6 gearbox, 6 speeds.",
     "line_ar": "علبة التروس: علبة G 56-6، 6 سرعات.",
     "line_en": "Gearbox: G 56-6 gearbox, 6 speeds.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "atego-918-brakes",
     "category": "brakes",
     "label_en": "Brakes",
     "label_ar": "المكابح",
     "label_de": "Bremsen",
     "text_ar": "أقراص أمامية وخلفية مع ABS وقفل تفاضلي على المحور الخلفي.",
     "text_en": "Disc brakes front and rear with ABS; differential lock on rear axle.",
     "line_ar": "المكابح: أقراص أمامية وخلفية مع ABS وقفل تفاضلي على المحور الخلفي.",
     "line_en": "Brakes: Disc brakes front and rear with ABS; differential lock on rear axle.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    },
    {
     "id": "atego-918-weights",
     "category": "weights",
     "label_en": "Permissible weight",
     "label_ar": "الوزن المسموح",
     "label_de": "Zulässiges Gewicht",
     "text_ar": "الوزن الإجمالي التقني المسموح 9,500 كجم.",
     "text_en": "Technically permissible gross weight 9,500 kg.",
     "line_ar": "الوزن المسموح: الوزن الإجمالي التقني المسموح 9,500 كجم.",
     "line_en": "Permissible weight: Technically permissible gross weight 9,500 kg.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    }
   ]
  },
  {
   "modelKey": "atego-1218",
   "name": "Mercedes-Benz Atego 1218 4x2",
   "appliesToPresetKeys": [],
   "appliesToTruckModels": [
    "Mercedes-Benz Atego 1218"
   ],
   "sourceMarket": "UK (Mercedes-Benz UK official sheet)",
   "coverage": "verified",
   "sources": [
    {
     "title": "Mercedes-Benz UK – Atego 4x2 rigid 1218-1229 (11,990 kg GVW) specification sheet",
     "url": "https://tools.mercedes-benz.co.uk/current/trucks/specification-sheets/atego/atego-4x2-rigid-1218-1229.pdf"
    }
   ],
   "optionalSpecs": [
    {
     "id": "atego-1218-engine",
     "category": "engine",
     "label_en": "Engine",
     "label_ar": "الماكينة",
     "label_de": "Motor",
     "text_ar": "محرك OM 904 LA، 4 أسطوانات، سعة 4.25 لتر، شحن توربيني مع مبرّد هواء.",
     "text_en": "OM 904 LA 4-cylinder diesel, 4.25 L, turbo-intercooled.",
     "line_ar": "الماكينة: محرك OM 904 LA، 4 أسطوانات، سعة 4.25 لتر، شحن توربيني مع مبرّد هواء.",
     "line_en": "Engine: OM 904 LA 4-cylinder diesel, 4.25 L, turbo-intercooled.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "atego-1218-power",
     "category": "engine",
     "label_en": "Power / torque",
     "label_ar": "القدرة وعزم الدوران",
     "label_de": "Leistung / Drehmoment",
     "text_ar": "130 كيلوواط (177 حصان) عند 2200 د/د، وعزم 675 نيوتن.متر عند 1200-1600 د/د.",
     "text_en": "130 kW (177 PS) at 2,200 rpm; max. torque 675 Nm at 1,200–1,600 rpm.",
     "line_ar": "القدرة وعزم الدوران: 130 كيلوواط (177 حصان) عند 2200 د/د، وعزم 675 نيوتن.متر عند 1200-1600 د/د.",
     "line_en": "Power / torque: 130 kW (177 PS) at 2,200 rpm; max. torque 675 Nm at 1,200–1,600 rpm.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "atego-1218-gearbox",
     "category": "transmission",
     "label_en": "Gearbox",
     "label_ar": "علبة التروس",
     "label_de": "Getriebe",
     "text_ar": "علبة MB G60-6 عادية، 6 سرعات.",
     "text_en": "MB G60-6 6-speed synchromesh gearbox.",
     "line_ar": "علبة التروس: علبة MB G60-6 عادية، 6 سرعات.",
     "line_en": "Gearbox: MB G60-6 6-speed synchromesh gearbox.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "atego-1218-axles",
     "category": "chassis",
     "label_en": "Axles",
     "label_ar": "المحاور",
     "label_de": "Achsen",
     "text_ar": "محور أمامي 4,900 كجم، محور خلفي هيبويد 8,100 كجم.",
     "text_en": "Front axle 4,900 kg; rear hypoid axle 8,100 kg.",
     "line_ar": "المحاور: محور أمامي 4,900 كجم، محور خلفي هيبويد 8,100 كجم.",
     "line_en": "Axles: Front axle 4,900 kg; rear hypoid axle 8,100 kg.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "atego-1218-brakes",
     "category": "brakes",
     "label_en": "Brakes",
     "label_ar": "المكابح",
     "label_de": "Bremsen",
     "text_ar": "أقراص أمامية وخلفية (قطر 377 مم) مع ABS ونظام هواء ثنائي الدائرة.",
     "text_en": "Disc brakes front and rear (377 mm) with ABS; dual-circuit air system.",
     "line_ar": "المكابح: أقراص أمامية وخلفية (قطر 377 مم) مع ABS ونظام هواء ثنائي الدائرة.",
     "line_en": "Brakes: Disc brakes front and rear (377 mm) with ABS; dual-circuit air system.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "atego-1218-weights",
     "category": "weights",
     "label_en": "Gross weight",
     "label_ar": "الوزن الإجمالي",
     "label_de": "Gesamtgewicht",
     "text_ar": "الوزن الإجمالي 11,990 كجم.",
     "text_en": "Gross vehicle weight 11,990 kg.",
     "line_ar": "الوزن الإجمالي: الوزن الإجمالي 11,990 كجم.",
     "line_en": "Gross weight: Gross vehicle weight 11,990 kg.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    }
   ]
  },
  {
   "modelKey": "atego-1624",
   "name": "Mercedes-Benz Atego 1624 4x2",
   "appliesToPresetKeys": [],
   "appliesToTruckModels": [
    "Mercedes-Benz Atego 1624"
   ],
   "sourceMarket": "UK (Mercedes-Benz UK official sheet)",
   "coverage": "verified",
   "sources": [
    {
     "title": "Mercedes-Benz UK – Atego 4x2 rigid 1618-1629 (16,000 kg GVW) specification sheet",
     "url": "https://tools.mercedes-benz.co.uk/current/trucks/specification-sheets/atego/atego-4x2-rigid-1618-1629.pdf"
    }
   ],
   "optionalSpecs": [
    {
     "id": "atego-1624-engine",
     "category": "engine",
     "label_en": "Engine",
     "label_ar": "الماكينة",
     "label_de": "Motor",
     "text_ar": "محرك OM 906 LA، 6 أسطوانات، سعة 6.37 لتر، شحن توربيني مع مبرّد هواء.",
     "text_en": "OM 906 LA 6-cylinder diesel, 6.37 L, turbo-intercooled.",
     "line_ar": "الماكينة: محرك OM 906 LA، 6 أسطوانات، سعة 6.37 لتر، شحن توربيني مع مبرّد هواء.",
     "line_en": "Engine: OM 906 LA 6-cylinder diesel, 6.37 L, turbo-intercooled.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "atego-1624-power",
     "category": "engine",
     "label_en": "Power / torque",
     "label_ar": "القدرة وعزم الدوران",
     "label_de": "Leistung / Drehmoment",
     "text_ar": "175 كيلوواط (238 حصان) عند 2200 د/د، وعزم 850 نيوتن.متر عند 1200-1600 د/د.",
     "text_en": "175 kW (238 PS) at 2,200 rpm; max. torque 850 Nm at 1,200–1,600 rpm.",
     "line_ar": "القدرة وعزم الدوران: 175 كيلوواط (238 حصان) عند 2200 د/د، وعزم 850 نيوتن.متر عند 1200-1600 د/د.",
     "line_en": "Power / torque: 175 kW (238 PS) at 2,200 rpm; max. torque 850 Nm at 1,200–1,600 rpm.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "atego-1624-gearbox",
     "category": "transmission",
     "label_en": "Gearbox",
     "label_ar": "علبة التروس",
     "label_de": "Getriebe",
     "text_ar": "علبة MB G85-6 عادية، 6 سرعات.",
     "text_en": "MB G85-6 6-speed synchromesh gearbox.",
     "line_ar": "علبة التروس: علبة MB G85-6 عادية، 6 سرعات.",
     "line_en": "Gearbox: MB G85-6 6-speed synchromesh gearbox.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "atego-1624-axles",
     "category": "chassis",
     "label_en": "Axles",
     "label_ar": "المحاور",
     "label_de": "Achsen",
     "text_ar": "محور أمامي 6,100 كجم، محور خلفي هيبويد 10,500 كجم.",
     "text_en": "Front axle 6,100 kg; rear hypoid axle 10,500 kg.",
     "line_ar": "المحاور: محور أمامي 6,100 كجم، محور خلفي هيبويد 10,500 كجم.",
     "line_en": "Axles: Front axle 6,100 kg; rear hypoid axle 10,500 kg.",
     "varies_by_vehicle": false,
     "defaultSelected": false
    },
    {
     "id": "atego-1624-weights",
     "category": "weights",
     "label_en": "Gross weight",
     "label_ar": "الوزن الإجمالي",
     "label_de": "Gesamtgewicht",
     "text_ar": "الوزن الإجمالي 16,000 كجم.",
     "text_en": "Gross vehicle weight 16,000 kg.",
     "line_ar": "الوزن الإجمالي: الوزن الإجمالي 16,000 كجم.",
     "line_en": "Gross weight: Gross vehicle weight 16,000 kg.",
     "varies_by_vehicle": true,
     "defaultSelected": false
    }
   ]
  }
 ],
 "notCovered": [
  {
   "models": [
    "Actros MP3 1841 (mp3-1841)"
   ],
   "reason": "No official sheet found (UK sheet starts at 1844; only 3241K tipper shows the 300 kW/408 PS OM 501 LA)."
  },
  {
   "models": [
    "Actros MP4 1844 (mp4-1844)"
   ],
   "reason": "No official MP4 1844 sheet found."
  },
  {
   "models": [
    "Actros 1836,1840,1841,1843,1846,2541,2640,2641,2643,3340,3341,3344,3350, MB 2040, MB 3340/3341/3350, MB 4061 6x6"
   ],
   "reason": "No official sheet matching the exact type found; MP3 3344 not in UK sheet (3346-3355 only)."
  },
  {
   "models": [
    "Arocs 3340, 4140, 4542 (and MB Arocs 4140-K, 4542-K)"
   ],
   "reason": "Official sheet for exact type not found (4145 K covered, 4851 K in same brochure not extracted)."
  },
  {
   "models": [
    "Axor 1833, 2540 (partial), 3340"
   ],
   "reason": "No official 1833/3340 sheet found."
  },
  {
   "models": [
    "Atego 1223, 1518, 1623, 1824"
   ],
   "reason": "Not in fetched official sheets (1218, 1624 covered)."
  },
  {
   "models": [
    "Unimog, Econic, Zetros, FUSO Canter/Fighter, Sprinter, Vito, MAN TGS"
   ],
   "reason": "Out of scope for this pass (different product lines/brand); no sheet gathered."
  }
 ]
};
})();
