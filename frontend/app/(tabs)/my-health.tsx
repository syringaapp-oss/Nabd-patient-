import React, { useState, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  Dimensions,
  Platform,
} from "react-native";
import { StatusBar } from "expo-status-bar";

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");

// ═════ COLORS & THEME ═════
const C = {
  blue: "#007AFF",
  blueDk: "#0055D4",
  green: "#34C759",
  red: "#FF3B30",
  orange: "#FF9500",
  purple: "#AF52DE",
  yellow: "#FFCC00",
  teal: "#30B0C7",
  pink: "#FF2D55",
  indigo: "#5856D6",
};

const getTheme = (dk) => dk ? {
  bg: "#000000",
  s1: "#1C1C1E",
  s2: "#2C2C2E",
  s3: "#3A3A3C",
  t1: "#FFFFFF",
  t2: "rgba(255,255,255,0.75)",
  t3: "rgba(255,255,255,0.45)",
  t4: "rgba(255,255,255,0.18)",
  sep: "rgba(255,255,255,0.1)",
  glass: "rgba(28,28,30,0.85)",
} : {
  bg: "#F2F2F7",
  s1: "#FFFFFF",
  s2: "#F2F2F7",
  s3: "#E5E5EA",
  t1: "#000000",
  t2: "rgba(0,0,0,0.6)",
  t3: "#8E8E93",
  t4: "#C7C7CC",
  sep: "rgba(60,60,67,0.12)",
  glass: "rgba(255,255,255,0.9)",
};

// ═════ STATIC DATA ═════
const PROFILE_DATA = {
  name: "أحمد علي الشمري", age: 32, gender: "ذكر", blood: "O+",
  phone: "+966 55 123 4567", email: "ahmed@email.com", fileNo: "NP-078451",
  insurance: { company: "بوبا العربية", policy: "4521-8834", expires: "2026-03-15" },
  chronic: [
    { id: 1, name: "مرحلة ما قبل السكري", since: "2023", doctor: "د. سارة العمري", icon: "🩸", color: C.orange, notes: "HbA1c = 6.2% — مراقبة كل 3 أشهر" },
    { id: 2, name: "ارتفاع ضغط — مرحلة 1", since: "2022", doctor: "د. محمد الزهراني", icon: "🫀", color: C.red, notes: "أملوديبين 5mg يومياً + تقليل الملح" },
    { id: 3, name: "نقص فيتامين د", since: "2024", doctor: "د. سارة العمري", icon: "☀️", color: C.yellow, notes: "فيتامين د 5000IU أسبوعياً" },
  ],
  allergies: [
    { id: 1, type: "دواء", name: "البنسلين", severity: "شديدة", reaction: "طفح جلدي + تورم", icon: "💊", color: C.red },
    { id: 2, type: "دواء", name: "الأسبرين", severity: "متوسطة", reaction: "ضيق تنفس", icon: "💊", color: C.orange },
    { id: 3, type: "طعام", name: "المكسرات", severity: "خفيفة", reaction: "حكة", icon: "🥜", color: C.yellow },
  ],
};

const MEDS = [
  { id: 1, name: "ميتفورمين 500mg", brand: "جلوكوفاج", freq: "مرتين يومياً", times: ["8:00 ص", "8:00 م"], food: "بعد الأكل", color: C.blue, emoji: "💊", remaining: 12, total: 60, nextRefill: "15 يونيو", adherence: 92 },
  { id: 2, name: "أملوديبين 5mg", brand: "نورفاسك", freq: "مرة يومياً", times: ["9:00 ص"], food: "أي وقت", color: C.red, emoji: "❤️", remaining: 25, total: 30, nextRefill: "28 يونيو", adherence: 88 },
  { id: 3, name: "فيتامين د 5000IU", brand: "دي-فيت", freq: "أسبوعياً", times: ["الجمعة صباحاً"], food: "مع دهون", color: C.yellow, emoji: "☀️", remaining: 8, total: 12, nextRefill: "10 يوليو", adherence: 100 },
];

const SUGAR_READINGS = [
  { date: "14 يونيو", time: "7:30 ص", type: "صائم", value: 95, unit: "mg/dL" },
  { date: "14 يونيو", time: "2:00 م", type: "بعد الأكل", value: 145, unit: "mg/dL" },
  { date: "13 يونيو", time: "7:45 ص", type: "صائم", value: 98, unit: "mg/dL" },
  { date: "13 يونيو", time: "1:30 م", type: "عشوائي", value: 130, unit: "mg/dL" },
  { date: "12 يونيو", time: "8:00 ص", type: "صائم", value: 102, unit: "mg/dL" },
  { date: "10 يونيو", time: "—", type: "تراكمي HbA1c", value: 6.2, unit: "%" },
];

const BP_READINGS = [
  { date: "14 يونيو", time: "8:00 ص", sys: 120, dia: 80, pulse: 72 },
  { date: "13 يونيو", time: "7:30 ص", sys: 125, dia: 82, pulse: 74 },
  { date: "12 يونيو", time: "9:00 ص", sys: 118, dia: 78, pulse: 70 },
  { date: "11 يونيو", time: "8:15 ص", sys: 122, dia: 80, pulse: 73 },
  { date: "10 يونيو", time: "7:45 ص", sys: 128, dia: 85, pulse: 76 },
];

const PRESCRIPTIONS = [
  { id: 1, doctor: "د. سارة العمري", specialty: "باطنة", date: "14 يونيو 2025", diagnosis: "مرحلة ما قبل السكري", meds: ["ميتفورمين 500mg", "أوميغا-3", "فيتامين د"], addedToReminder: true },
  { id: 2, doctor: "د. محمد الزهراني", specialty: "قلب", date: "2 مايو 2025", diagnosis: "ارتفاع ضغط", meds: ["أملوديبين 5mg", "أسبرين 81mg"], addedToReminder: true },
  { id: 3, doctor: "د. نورة الشمري", specialty: "جلدية", date: "20 أبريل 2025", diagnosis: "أكزيما خفيفة", meds: ["كريم بيتاميثازون"], addedToReminder: false },
];

const LAB_RESULTS = [
  { id: 1, lab: "مختبرات السلامة", date: "10 يونيو 2025", tests: [
    { name: "CBC صورة دم", value: "طبيعي", status: "normal" },
    { name: "HbA1c", value: "6.2%", status: "warning", ref: "< 5.7%" },
    { name: "LDL كوليسترول", value: "142 mg/dL", status: "high", ref: "< 100 mg/dL" },
  ]},
];

const FAMILY = [
  { id: 1, name: "عبدالله الشمري", relation: "والد", age: 62, emoji: "👴", blood: "A+", conditions: ["سكري نوع 2", "ضغط"], meds: ["ميتفورمين 1000mg", "أملوديبين 10mg"], lastMedCheck: "منذ ساعة", missed: false, color: C.blue, phone: "+966 55 987 6543", lastVisit: "10 يونيو", allergies: ["البنسلين"] },
  { id: 2, name: "سارة أحمد", relation: "زوجة", age: 28, emoji: "👩", blood: "B+", conditions: ["غدة درقية"], meds: ["إلتروكسين 50mcg"], lastMedCheck: "الآن", missed: false, color: C.pink, phone: "+966 55 111 2222", lastVisit: "5 يونيو", allergies: [] },
];

// ═════ REUSABLE COMPONENTS ═════
function Header({ dk, title, onBack, rightButton }) {
  const th = getTheme(dk);
  return (
    <View style={[styles.headerContainer, { borderBottomColor: th.sep }]}>
      <TouchableOpacity onPress={onBack} style={[styles.backButton, { backgroundColor: th.s3 }]}>
        <Text style={{ color: C.blue, fontSize: 20, fontWeight: "bold" }}>➔</Text>
      </TouchableOpacity>
      <Text style={[styles.headerTitle, { color: th.t1 }]}>{title}</Text>
      {rightButton ? rightButton : <View style={{ width: 38 }} />}
    </View>
  );
}

function MiniChartSimulator({ data, color }) {
  return (
    <View style={styles.chartContainer}>
      {data.map((val, idx) => {
        const heightPercent = Math.min(Math.max((val / Math.max(...data)) * 100, 20), 100);
        return (
          <View key={idx} style={styles.chartBarWrapper}>
            <View style={[styles.chartBar, { height: `${heightPercent}%`, backgroundColor: color }]} />
          </View>
        );
      })}
    </View>
  );
}

// ═══════════════════════════════════════════════════════
// MAIN COMPONENT EXPORT
// ═══════════════════════════════════════════════════════
export default function App() {
  const [dk, setDk] = useState(false);
  const [view, setView] = useState("hub");
  const [showMedAlert, setShowMedAlert] = useState(false);
  const th = getTheme(dk);

  const renderView = () => {
    switch (view) {
      case "hub":
        return <HubScreen dk={dk} go={setView} setShowMedAlert={setShowMedAlert} />;
      case "meds":
        return <MedsScreen dk={dk} onBack={() => setView("hub")} />;
      case "sugar":
        return <SugarScreen dk={dk} onBack={() => setView("hub")} />;
      case "bp":
        return <BPScreen dk={dk} onBack={() => setView("hub")} />;
      case "chronic":
        return <ChronicScreen dk={dk} onBack={() => setView("hub")} />;
      case "allergies":
        return <AllergiesScreen dk={dk} onBack={() => setView("hub")} />;
      case "rxs":
        return <RxScreen dk={dk} onBack={() => setView("hub")} />;
      case "labs":
        return <LabsScreen dk={dk} onBack={() => setView("hub")} />;
      case "family":
        return <FamilyScreen dk={dk} onBack={() => setView("hub")} />;
      case "qr":
        return <QRScreen dk={dk} onBack={() => setView("hub")} />;
      case "settings":
        return <SettingsScreen dk={dk} onBack={() => setView("hub")} toggleDk={() => setDk(!dk)} />;
      case "emergency":
        return <EmergencyScreen onBack={() => setView("hub")} />;
      default:
        return <HubScreen dk={dk} go={setView} setShowMedAlert={setShowMedAlert} />;
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: th.bg }]}>
      <StatusBar style={dk ? "light" : "dark"} />
      
      {/* View Router */}
      {renderView()}

      {/* Realtime Alert Overlay Panel */}
      {showMedAlert && (
        <View style={styles.alertOverlay}>
          <Text style={{ fontSize: 60, marginBottom: 10 }}>💊</Text>
          <Text style={styles.alertTitle}>موعد جرعتك الحالية!</Text>
          <Text style={styles.alertSubtitle}>ميتفورمين 500mg — بعد الغداء</Text>
          <TouchableOpacity style={styles.alertBtnSuccess} onPress={() => setShowMedAlert(false)}>
            <Text style={styles.btnText}>✅ تم أخذ الجرعة</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.alertBtnDismiss} onPress={() => setShowMedAlert(false)}>
            <Text style={{ color: C.red, fontWeight: "600" }}>تخطي الجرعة</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Quick Navigation Dev Pills at Bottom */}
      <View style={[styles.devPillsContainer, { backgroundColor: th.s1 }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 10 }}>
          {[
            { id: "hub", name: "الملف" }, { id: "meds", name: "الأدوية" },
            { id: "sugar", name: "السكر" }, { id: "bp", name: "الضغط" },
            { id: "chronic", name: "المزمنة" }, { id: "family", name: "العائلة" },
            { id: "settings", name: "الإعدادات" }, { id: "emergency", name: "🚨 استغاثة" }
          ].map((pill) => (
            <TouchableOpacity
              key={pill.id}
              style={[styles.devPill, { backgroundColor: view === pill.id ? C.blue : th.s3 }]}
              onPress={() => setView(pill.id)}
            >
              <Text style={{ color: view === pill.id ? "#fff" : th.t1, fontSize: 12, fontWeight: "600" }}>{pill.name}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

// ═══════════════════════════════════════════════════════
// SCREEN 1: HUB MAIN MASTER
// ═══════════════════════════════════════════════════════
function HubScreen({ dk, go, setShowMedAlert }) {
  const th = getTheme(dk);
  return (
    <ScrollView style={{ flex: 1, width: "100%" }} contentContainerStyle={{ padding: 16, paddingBottom: 100 }}>
      
      {/* Mini App Header Branding */}
      <View style={styles.brandingRow}>
        <View style={styles.brandingBadge}>
          <Text style={styles.brandingText}>نبض بلس · الروابط الذكية</Text>
        </View>
        <TouchableOpacity style={[styles.themeToggle, { backgroundColor: th.s1 }]} onPress={() => setShowMedAlert(true)}>
          <Text>⏰</Text>
        </TouchableOpacity>
      </View>

      {/* PROFILE GLASS CARD */}
      <View style={[styles.profileCard, { backgroundColor: C.blue }]}>
        <View style={styles.profileHeader}>
          <View style={styles.avatarCircle}>
            <Text style={{ fontSize: 32 }}>👤</Text>
          </View>
          <View style={{ flex: 1, marginRight: 12 }}>
            <Text style={styles.profileName}>{PROFILE_DATA.name}</Text>
            <Text style={styles.profileMeta}>{PROFILE_DATA.age} سنة • {PROFILE_DATA.blood} • {PROFILE_DATA.gender}</Text>
            <Text style={styles.profileInsurance}>📋 {PROFILE_DATA.insurance.company}</Text>
          </View>
        </View>
        <View style={styles.fileNoContainer}>
          <Text style={{ color: "rgba(255,255,255,0.6)", fontSize: 12 }}>رقم الملف الطبي:</Text>
          <Text style={styles.fileNoText}>{PROFILE_DATA.fileNo}</Text>
        </View>
      </View>

      {/* QUICK REMINDER CHIP */}
      <TouchableOpacity style={[styles.reminderBar, { backgroundColor: th.s1, borderColor: C.yellow }]} onPress={() => setShowMedAlert(true)}>
        <Text style={{ fontSize: 18, marginLeft: 8 }}>⏰</Text>
        <View style={{ flex: 1 }}>
          <Text style={{ color: C.yellow, fontWeight: "700", fontSize: 14 }}>جرعة قادمة خلال 30 دقيقة</Text>
          <Text style={{ color: th.t3, fontSize: 12 }}>ميتفورمين 500mg — بعد الغداء</Text>
        </View>
        <Text style={{ color: th.t3 }}>◀</Text>
      </TouchableOpacity>

      {/* VITALS HORIZONTAL STRIP */}
      <Text style={[styles.sectionTitle, { color: th.t1 }]}>المؤشرات الحيوية</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 20 }}>
        {[
          { label: "السكر", val: "95", unit: "mg/dL", icon: "🩸", color: C.green, data: [110, 98, 95, 102, 95], target: "sugar" },
          { label: "الضغط", val: "120/80", unit: "mmHg", icon: "🫀", color: C.blue, data: [130, 125, 122, 120, 120], target: "bp" },
          { label: "الوزن", val: "75", unit: "كجم", icon: "⚖️", color: C.teal, data: [78, 77, 76, 75, 75], target: "hub" },
        ].map((v, i) => (
          <TouchableOpacity key={i} style={[styles.vitalMiniCard, { backgroundColor: th.s1 }]} onPress={() => go(v.target)}>
            <View style={styles.vitalMiniHeader}>
              <Text style={{ fontSize: 18 }}>{v.icon}</Text>
              <Text style={[styles.vitalLabel, { color: th.t3 }]}>{v.label}</Text>
            </View>
            <Text style={[styles.vitalValue, { color: th.t1 }]}>{v.val} <Text style={{ fontSize: 11, color: th.t3 }}>{v.unit}</Text></Text>
            <MiniChartSimulator data={v.data} color={v.color} />
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* MAIN LIST OPTIONS MENU */}
      <Text style={[styles.sectionTitle, { color: th.t1 }]}>الملف الصحي والأدوات</Text>
      <View style={[styles.menuListContainer, { backgroundColor: th.s1 }]}>
        {[
          { icon: "💊", label: "أدويتي وتذكيراتي", sub: "3 أدوية نشطة حالياً", target: "meds", color: C.blue },
          { icon: "🏥", label: "الأمراض المزمنة", sub: "متابعة الحالات الطبية الحالية", target: "chronic", color: C.red },
          { icon: "⚠️", label: "الحساسية", sub: "3 حالات حساسية مسجلة", target: "allergies", color: C.orange },
          { icon: "📄", label: "الروشتات الرقمية", sub: "الوصفات الطبية الصادرة من الأطباء", target: "rxs", color: C.indigo },
          { icon: "🔬", label: "نتائج التحاليل", sub: "التقارير المخبرية الشاملة", target: "labs", color: C.teal },
          { icon: "👨‍👩‍👧", label: "كارت العائلة", sub: "ملفات التابعين والأقارب للرعاية", target: "family", color: C.pink },
          { icon: "📱", label: "ملفي الطبي الرقمي QR", sub: "كود المسح السريع في العيادات", target: "qr", color: C.blue },
          { icon: "⚙️", label: "الإعدادات العامة", sub: "الوضع الداكن، الإشعارات، واللغة", target: "settings", color: C.teal }
        ].map((item, idx) => (
          <TouchableOpacity key={idx} style={[styles.menuItem, { borderBottomColor: th.sep }]} onPress={() => go(item.target)}>
            <View style={[styles.menuItemIconBg, { backgroundColor: `${item.color}15` }]}>
              <Text style={{ fontSize: 18 }}>{item.icon}</Text>
            </View>
            <View style={{ flex: 1, marginRight: 12 }}>
              <Text style={[styles.menuItemLabel, { color: th.t1 }]}>{item.label}</Text>
              <Text style={[styles.menuItemSub, { color: th.t3 }]}>{item.sub}</Text>
            </View>
            <Text style={{ color: th.t4, fontSize: 16 }}>◀</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* EMERGENCY BIG RED BUTTON */}
      <View style={styles.emergencyContainer}>
        <TouchableOpacity style={styles.emergencyButton} onPress={() => go("emergency")}>
          <Text style={{ fontSize: 28 }}>🚨</Text>
          <Text style={styles.emergencyButtonText}>استغاثة SOS</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

// ═══════════════════════════════════════════════════════
// SCREEN 2: MEDS REMINDERS SCREEN
// ═══════════════════════════════════════════════════════
function MedsScreen({ dk, onBack }) {
  const th = getTheme(dk);
  return (
    <View style={{ flex: 1, width: "100%" }}>
      <Header dk={dk} title="أدويتي وتذكيراتي" onBack={onBack} />
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        {MEDS.map((med) => {
          const refillProgress = (med.remaining / med.total) * 100;
          return (
            <View key={med.id} style={[styles.subScreenCard, { backgroundColor: th.s1 }]}>
              <View style={styles.cardHeaderRow}>
                <View style={[styles.cardIconBox, { backgroundColor: `${med.color}15` }]}>
                  <Text style={{ fontSize: 22 }}>{med.emoji}</Text>
                </View>
                <View style={{ flex: 1, marginRight: 12 }}>
                  <Text style={[styles.medNameText, { color: th.t1 }]}>{med.name}</Text>
                  <Text style={{ color: th.t3, fontSize: 12 }}>{med.brand} • {med.freq}</Text>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={{ color: med.color, fontWeight: "700" }}>{med.adherence}%</Text>
                  <Text style={{ color: th.t3, fontSize: 10 }}>الالتزام</Text>
                </View>
              </View>
              
              <View style={styles.medTimesRow}>
                {med.times.map((t, idx) => (
                  <View key={idx} style={[styles.timeBadge, { backgroundColor: `${med.color}15` }]}>
                    <Text style={{ color: med.color, fontSize: 11, fontWeight: "600" }}>⏰ {t}</Text>
                  </View>
                ))}
                <View style={[styles.timeBadge, { backgroundColor: `${C.green}15` }]}>
                  <Text style={{ color: C.green, fontSize: 11, fontWeight: "600" }}>🍽️ {med.food}</Text>
                </View>
              </View>

              {/* Stock Indicator Progress Bar */}
              <View style={{ marginTop: 14 }}>
                <View style={styles.stockTextRow}>
                  <Text style={{ color: th.t3, fontSize: 11 }}>المتبقي في العلبة: {med.remaining} حبة</Text>
                  <Text style={{ color: refillProgress < 25 ? C.red : th.t3, fontSize: 11 }}>إعادة الطلب: {med.nextRefill}</Text>
                </View>
                <View style={[styles.progressBarBg, { backgroundColor: th.s3 }]}>
                  <View style={[styles.progressBarFill, { width: `${refillProgress}%`, backgroundColor: med.color }]} />
                </View>
              </View>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

// ═══════════════════════════════════════════════════════
// SCREEN 3: SUGAR READINGS LOG
// ═══════════════════════════════════════════════════════
function SugarScreen({ dk, onBack }) {
  const th = getTheme(dk);
  return (
    <View style={{ flex: 1, width: "100%" }}>
      <Header dk={dk} title="قراءات سكر الدم" onBack={onBack} />
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        <View style={[styles.subScreenCard, { backgroundColor: th.s1 }]}>
          <Text style={[styles.cardTitle, { color: th.t1 }]}>مخطط القراءات الصباحية</Text>
          <MiniChartSimulator data={[110, 105, 98, 95, 102]} color={C.blue} />
        </View>

        {SUGAR_READINGS.map((r, i) => (
          <View key={i} style={[styles.readingRowItem, { backgroundColor: th.s1, borderBottomColor: th.sep }]}>
            <View>
              <Text style={[styles.badgeType, { backgroundColor: C.orange + "15", color: C.orange }]}>{r.type}</Text>
              <Text style={{ color: th.t3, fontSize: 11, marginTop: 4 }}>{r.date} • {r.time}</Text>
            </View>
            <Text style={[styles.readingValueText, { color: r.value > 120 ? C.red : C.green }]}>
              {r.value} <Text style={{ fontSize: 12, color: th.t3 }}>{r.unit}</Text>
            </Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

// ═══════════════════════════════════════════════════════
// SCREEN 4: BLOOD PRESSURE LOG
// ═══════════════════════════════════════════════════════
function BPScreen({ dk, onBack }) {
  const th = getTheme(dk);
  return (
    <View style={{ flex: 1, width: "100%" }}>
      <Header dk={dk} title="قياسات ضغط الدم" onBack={onBack} />
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        {BP_READINGS.map((r, i) => (
          <View key={i} style={[styles.readingRowItem, { backgroundColor: th.s1 }]}>
            <View>
              <Text style={{ color: th.t1, fontWeight: "600" }}>{r.date} — {r.time}</Text>
              <Text style={{ color: C.red, fontSize: 12, marginTop: 4 }}>💓 {r.pulse} نبضة / دقيقة</Text>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={{ fontSize: 22, fontWeight: "800", color: th.t1 }}>{r.sys}/{r.dia}</Text>
              <Text style={{ color: th.t3, fontSize: 10 }}>mmHg</Text>
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

// ═══════════════════════════════════════════════════════
// SCREEN 5: CHRONIC DISEASES
// ═══════════════════════════════════════════════════════
function ChronicScreen({ dk, onBack }) {
  const th = getTheme(dk);
  return (
    <View style={{ flex: 1, width: "100%" }}>
      <Header dk={dk} title="الأمراض المزمنة" onBack={onBack} />
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        {PROFILE_DATA.chronic.map((item) => (
          <View key={item.id} style={[styles.subScreenCard, { backgroundColor: th.s1 }]}>
            <View style={{ flexDirection: "row-reverse", alignItems: "center" }}>
              <View style={[styles.cardIconBox, { backgroundColor: item.color + "15" }]}>
                <Text style={{ fontSize: 20 }}>{item.icon}</Text>
              </View>
              <View style={{ flex: 1, marginRight: 12 }}>
                <Text style={[styles.medNameText, { color: th.t1 }]}>{item.name}</Text>
                <Text style={{ color: th.t3, fontSize: 12 }}>تاريخ التشخيص: {item.since} • {item.doctor}</Text>
              </View>
            </View>
            <Text style={[styles.notesContainer, { backgroundColor: th.s2, color: th.t2 }]}>{item.notes}</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

// ═══════════════════════════════════════════════════════
// SCREEN 6: ALLERGIES
// ═══════════════════════════════════════════════════════
function AllergiesScreen({ dk, onBack }) {
  const th = getTheme(dk);
  return (
    <View style={{ flex: 1, width: "100%" }}>
      <Header dk={dk} title="سجل الحساسية" onBack={onBack} />
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        {PROFILE_DATA.allergies.map((item) => (
          <View key={item.id} style={[styles.readingRowItem, { backgroundColor: th.s1, borderRightWidth: 4, borderRightColor: item.color }]}>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: "row-reverse", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={[styles.medNameText, { color: th.t1 }]}>{item.icon} {item.name}</Text>
                <Text style={[styles.badgeType, { backgroundColor: item.color + "15", color: item.color }]}>{item.severity}</Text>
              </View>
              <Text style={{ color: C.red, fontSize: 12, marginTop: 6, textAlign: "right" }}>⚠️ رد الفعل: {item.reaction}</Text>
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

// ═══════════════════════════════════════════════════════
// SCREEN 7: PRESCRIPTIONS DIGITAL
// ═══════════════════════════════════════════════════════
function RxScreen({ dk, onBack }) {
  const th = getTheme(dk);
  return (
    <View style={{ flex: 1, width: "100%" }}>
      <Header dk={dk} title="الروشتات الرقمية" onBack={onBack} />
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        {PRESCRIPTIONS.map((rx) => (
          <View key={rx.id} style={[styles.subScreenCard, { backgroundColor: th.s1 }]}>
            <Text style={{ color: th.t1, fontWeight: "700", fontSize: 16 }}>{rx.doctor}</Text>
            <Text style={{ color: th.t3, fontSize: 12, marginBottom: 8 }}>{rx.specialty} • {rx.date}</Text>
            <Text style={{ color: th.t2, fontSize: 13, marginBottom: 8 }}>التشخيص: {rx.diagnosis}</Text>
            <View style={{ flexDirection: "row-reverse", flexWrap: "wrap", gap: 6 }}>
              {rx.meds.map((m, idx) => (
                <View key={idx} style={[styles.timeBadge, { backgroundColor: th.s2 }]}>
                  <Text style={{ color: th.t2, fontSize: 11 }}>💊 {m}</Text>
                </View>
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

// ═══════════════════════════════════════════════════════
// SCREEN 8: LAB REPORTS
// ═══════════════════════════════════════════════════════
function LabsScreen({ dk, onBack }) {
  const th = getTheme(dk);
  return (
    <View style={{ flex: 1, width: "100%" }}>
      <Header dk={dk} title="نتائج التحاليل المخبرية" onBack={onBack} />
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        {LAB_RESULTS.map((item) => (
          <View key={item.id} style={[styles.subScreenCard, { backgroundColor: th.s1 }]}>
            <Text style={{ color: th.t1, fontWeight: "700", fontSize: 16 }}>{item.lab}</Text>
            <Text style={{ color: th.t3, fontSize: 12, marginBottom: 12 }}>تاريخ التقرير: {item.date}</Text>
            {item.tests.map((t, idx) => (
              <View key={idx} style={[styles.menuItem, { borderBottomWidth: 0, paddingVertical: 8 }]}>
                <Text style={{ color: th.t1, flex: 1, textAlign: "right" }}>{t.name}</Text>
                <Text style={{ color: t.status === "normal" ? C.green : C.red, fontWeight: "700" }}>{t.value}</Text>
              </View>
            ))}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

// ═══════════════════════════════════════════════════════
// SCREEN 9: FAMILY HUB
// ═══════════════════════════════════════════════════════
function FamilyScreen({ dk, onBack }) {
  const th = getTheme(dk);
  return (
    <View style={{ flex: 1, width: "100%" }}>
      <Header dk={dk} title="كارت العائلة المشترك" onBack={onBack} />
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        {FAMILY.map((f) => (
          <View key={f.id} style={[styles.readingRowItem, { backgroundColor: th.s1 }]}>
            <Text style={{ fontSize: 24 }}>{f.emoji}</Text>
            <View style={{ flex: 1, marginRight: 12 }}>
              <Text style={{ color: th.t1, fontWeight: "700", fontSize: 15 }}>{f.name}</Text>
              <Text style={{ color: th.t3, fontSize: 12 }}>صلة القرابة: {f.relation} • {f.age} سنة</Text>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={{ color: C.green, fontSize: 11, fontWeight: "600" }}>{f.lastMedCheck}</Text>
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

// ═══════════════════════════════════════════════════════
// SCREEN 10: QR PROFILE DISPATCH
// ═══════════════════════════════════════════════════════
function QRScreen({ dk, onBack }) {
  const th = getTheme(dk);
  return (
    <View style={{ flex: 1, width: "100%" }}>
      <Header dk={dk} title="رمز الاستجابة السريع QR" onBack={onBack} />
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 20 }}>
        <View style={[styles.subScreenCard, { backgroundColor: "#FFF", padding: 24, alignItems: "center" }]}>
          {/* Simulated Grid Matrix Layout for QR Render */}
          <View style={styles.qrSimulationMatrix}>
            {Array.from({ length: 64 }).map((_, i) => (
              <View key={i} style={{ width: 18, height: 18, backgroundColor: Math.random() > 0.45 ? "#000" : "#FFF" }} />
            ))}
          </View>
          <Text style={{ color: C.blue, fontSize: 22, fontWeight: "800", letterSpacing: 4, marginTop: 16 }}>{PROFILE_DATA.fileNo}</Text>
          <Text style={{ color: "#8E8E93", fontSize: 12, marginTop: 4 }}>امسح الكود فوراً لمشاركة ملفك مع الطبيب</Text>
        </View>
      </View>
    </View>
  );
}

// ═══════════════════════════════════════════════════════
// SCREEN 11: SETTINGS OVERVIEW
// ═══════════════════════════════════════════════════════
function SettingsScreen({ dk, onBack, toggleDk }) {
  const th = getTheme(dk);
  return (
    <View style={{ flex: 1, width: "100%" }}>
      <Header dk={dk} title="الإعدادات العامة" onBack={onBack} />
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        <View style={[styles.menuListContainer, { backgroundColor: th.s1 }]}>
          <TouchableOpacity style={styles.menuItem} onPress={toggleDk}>
            <Text style={{ color: th.t1, flex: 1, textAlign: "right", fontSize: 15 }}>الوضع الداكن (Dark Mode)</Text>
            <Text style={{ fontSize: 18 }}>{dk ? "☀️" : "🌙"}</Text>
          </TouchableOpacity>
          <View style={styles.menuItem}>
            <Text style={{ color: th.t1, flex: 1, textAlign: "right", fontSize: 15 }}>إشعارات الهاتف الفورية</Text>
            <Text style={{ color: C.green, fontWeight: "600" }}>نشطة</Text>
          </View>
          <View style={[styles.menuItem, { borderBottomWidth: 0 }]}>
            <Text style={{ color: th.t1, flex: 1, textAlign: "right", fontSize: 15 }}>لغة التطبيق الافتراضية</Text>
            <Text style={{ color: th.t3 }}>العربية</Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

// ═══════════════════════════════════════════════════════
// SCREEN 12: EMERGENCY SOS LIVE BROADCAST SCREEN
// ═══════════════════════════════════════════════════════
function EmergencyScreen({ onBack }) {
  return (
    <View style={styles.emergencyFullScreen}>
      <Text style={{ fontSize: 80 }}>🚨</Text>
      <Text style={styles.sosTextMain}>تم إرسال نداء الاستغاثة!</Text>
      <Text style={styles.sosTextSub}>مشاركة الموقع الجغرافي الحي والملف الطبي جارية الآن مع الهلال الأحمر والمستشفى القريب.</Text>
      
      <View style={styles.sosStatusCard}>
        <Text style={{ color: C.green, fontWeight: "600", marginBottom: 4, textAlign: "right" }}>✓ تم تحديد الموقع عبر الـ GPS</Text>
        <Text style={{ color: C.green, fontWeight: "600", marginBottom: 4, textAlign: "right" }}>✓ بث إشعار الطوارئ لكافة أفراد العائلة</Text>
        <Text style={{ color: C.yellow, fontWeight: "600", textAlign: "right" }}>⏳ في انتظار استجابة أقرب مركبة إسعاف...</Text>
      </View>

      <TouchableOpacity style={styles.sosDismissBtn} onPress={onBack}>
        <Text style={{ color: "#FFF", fontWeight: "700", fontSize: 16 }}>← إلغاء أو عودة للتطبيق</Text>
      </TouchableOpacity>
    </View>
  );
}

// ═══════════════════════════════════════════════════════
// CENTRAL STYLESHEET CONFIGURATION
// ═══════════════════════════════════════════════════════
const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    paddingTop: Platform.OS === "android" ? 30 : 0,
  },
  brandingRow: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  brandingBadge: {
    backgroundColor: "rgba(0,122,255,0.1)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 100,
  },
  brandingText: {
    color: C.blue,
    fontSize: 12,
    fontWeight: "600",
  },
  themeToggle: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  profileCard: {
    borderRadius: 24,
    padding: 18,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 4,
  },
  profileHeader: {
    flexDirection: "row-reverse",
    alignItems: "center",
  },
  avatarCircle: {
    width: 60,
    height: 60,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.25)",
    alignItems: "center",
    justifyContent: "center",
  },
  profileName: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "700",
    textAlign: "right",
  },
  profileMeta: {
    color: "rgba(255,255,255,0.8)",
    fontSize: 12,
    marginTop: 2,
    textAlign: "right",
  },
  profileInsurance: {
    color: "rgba(255,255,255,0.9)",
    fontSize: 12,
    marginTop: 4,
    textAlign: "right",
  },
  fileNoContainer: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 14,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.15)",
  },
  fileNoText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: 1,
  },
  reminderBar: {
    flexDirection: "row-reverse",
    alignItems: "center",
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 10,
    textAlign: "right",
    paddingHorizontal: 2,
  },
  vitalMiniCard: {
    width: 130,
    padding: 12,
    borderRadius: 18,
    marginRight: 10,
  },
  vitalMiniHeader: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  vitalLabel: {
    fontSize: 11,
  },
  vitalValue: {
    fontSize: 18,
    fontWeight: "800",
    textAlign: "right",
  },
  chartContainer: {
    flexDirection: "row",
    height: 30,
    alignItems: "flex-end",
    justifyContent: "space-between",
    marginTop: 8,
  },
  chartBarWrapper: {
    flex: 1,
    height: "100%",
    justifyContent: "flex-end",
    marginHorizontal: 2,
  },
  chartBar: {
    width: "100%",
    borderRadius: 2,
  },
  menuListContainer: {
    borderRadius: 20,
    overflow: "hidden",
    marginBottom: 20,
  },
  menuItem: {
    flexDirection: "row-reverse",
    alignItems: "center",
    padding: 14,
    borderBottomWidth: 1,
  },
  menuItemIconBg: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  menuItemLabel: {
    fontSize: 14,
    fontWeight: "600",
    textAlign: "right",
  },
  menuItemSub: {
    fontSize: 11,
    marginTop: 2,
    textAlign: "right",
  },
  emergencyContainer: {
    alignItems: "center",
    marginVertical: 16,
  },
  emergencyButton: {
    backgroundColor: C.red,
    width: 120,
    height: 120,
    borderRadius: 60,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: C.red,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 6,
  },
  emergencyButtonText: {
    color: "#FFF",
    fontWeight: "800",
    fontSize: 13,
    marginTop: 4,
  },
  headerContainer: {
    flexDirection: "row-reverse",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 16,
    fontWeight: "700",
  },
  subScreenCard: {
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
  },
  cardHeaderRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
  },
  cardIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  medNameText: {
    fontSize: 15,
    fontWeight: "700",
    textAlign: "right",
  },
  medTimesRow: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 12,
  },
  timeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  stockTextRow: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  progressBarBg: {
    height: 6,
    borderRadius: 3,
    overflow: "hidden",
  },
  progressBarFill: {
    height: "100%",
    borderRadius: 3,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 8,
    textAlign: "right",
  },
  readingRowItem: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 14,
    borderRadius: 14,
    marginBottom: 10,
  },
  badgeType: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    fontSize: 11,
    fontWeight: "600",
    alignSelf: "flex-end",
  },
  readingValueText: {
    fontSize: 20,
    fontWeight: "800",
  },
  notesContainer: {
    marginTop: 10,
    padding: 10,
    borderRadius: 10,
    fontSize: 12,
    lineHeight: 18,
    textAlign: "right",
  },
  qrSimulationMatrix: {
    width: 144,
    height: 144,
    flexDirection: "row",
    flexWrap: "wrap",
    backgroundColor: "#FFF",
  },
  alertOverlay: {
    position: "absolute",
    top: 0, bottom: 0, left: 0, right: 0,
    backgroundColor: "rgba(0,0,0,0.9)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    zIndex: 999,
  },
  alertTitle: {
    color: "#FFF",
    fontSize: 22,
    fontWeight: "700",
    marginTop: 12,
  },
  alertSubtitle: {
    color: "#A2A2A2",
    fontSize: 14,
    marginTop: 4,
    marginBottom: 24,
  },
  alertBtnSuccess: {
    backgroundColor: C.green,
    width: "100%",
    padding: 16,
    borderRadius: 14,
    alignItems: "center",
  },
  btnText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "700",
  },
  alertBtnDismiss: {
    marginTop: 14,
    padding: 10,
  },
  emergencyFullScreen: {
    flex: 1,
    backgroundColor: "#0A0000",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  sosTextMain: {
    color: "#FFF",
    fontSize: 22,
    fontWeight: "700",
    marginTop: 14,
  },
  sosTextSub: {
    color: "rgba(255,255,255,0.6)",
    textAlign: "center",
    fontSize: 13,
    lineHeight: 18,
    marginTop: 6,
    marginBottom: 20,
  },
  sosStatusCard: {
    backgroundColor: "rgba(255,255,255,0.05)",
    width: "100%",
    padding: 14,
    borderRadius: 14,
    marginBottom: 24,
  },
  sosDismissBtn: {
    backgroundColor: "rgba(255,255,255,0.15)",
    width: "100%",
    padding: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  devPillsContainer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: "rgba(0,0,0,0.05)",
  },
  devPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 100,
    marginLeft: 6,
  },
});
