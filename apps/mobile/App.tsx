import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import * as SecureStore from "expo-secure-store";
import { StatusBar } from "expo-status-bar";
import { EMERGENCY_NOTICE } from "@carelink/shared";

const API_URL =
  process.env.EXPO_PUBLIC_API_URL ??
  "https://drsljz2koi.execute-api.ap-south-1.amazonaws.com/v1";
const COGNITO_CLIENT_ID =
  process.env.EXPO_PUBLIC_COGNITO_CLIENT_ID ?? "3elh2h71pdanu7abe9aii0asnd";
const AWS_REGION = process.env.EXPO_PUBLIC_AWS_REGION ?? "ap-south-1";

interface Doctor {
  id: string;
  fullName: string;
  specialization: string;
  city: string;
  clinicId: string;
  feeInr: number;
}

interface Slot {
  startUtc: string;
  localTime: string;
  available: boolean;
}

interface Appointment {
  id: string;
  clinicId: string;
  startUtc: string;
  status: string;
  feeInr: number;
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

function getStatusColors(status: string, dark: boolean) {
  switch (status) {
    case "CONFIRMED":
      return { bg: dark ? "#064E3B" : "#D1FAE5", text: dark ? "#A7F3D0" : "#065F46" };
    case "PENDING_CONFIRMATION":
      return { bg: dark ? "#78350F" : "#FEF3C7", text: dark ? "#FDE68A" : "#92400E" };
    case "COMPLETED":
      return { bg: dark ? "#1E3A8A" : "#DBEAFE", text: dark ? "#BFDBFE" : "#1E40AF" };
    default:
      return { bg: dark ? "#881337" : "#FFE4E6", text: dark ? "#FECDD3" : "#9F1239" };
  }
}

export default function App() {
  const [token, setToken] = useState<string | null>(null);
  const [email, setEmail] = useState("patient.one@carelink.demo");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [dark, setDark] = useState(false);
  const [tab, setTab] = useState<"doctors" | "appointments">("doctors");

  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<Doctor | null>(null);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);

  useEffect(() => {
    SecureStore.getItemAsync("cl_id_token").then((t) => {
      if (t) {
        setToken(t);
        loadData(t);
      }
    });
  }, []);

  async function api(path: string, authToken: string, init?: RequestInit) {
    const res = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${authToken}`,
        ...(init?.headers ?? {}),
      },
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error?.message ?? "Request failed");
    return data;
  }

  async function loadData(authToken: string) {
    setLoading(true);
    try {
      const [docRes, apptRes] = await Promise.all([
        api("/doctors", authToken),
        api("/appointments", authToken),
      ]);
      setDoctors(docRes.doctors ?? []);
      setAppointments(apptRes.appointments ?? []);
    } catch (e: unknown) {
      Alert.alert("Error", e instanceof Error ? e.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }

  async function handleLogin() {
    setLoading(true);
    try {
      const res = await fetch(`https://cognito-idp.${AWS_REGION}.amazonaws.com/`, {
        method: "POST",
        headers: {
          "content-type": "application/x-amz-json-1.1",
          "x-amz-target": "AWSCognitoIdentityProviderService.InitiateAuth",
        },
        body: JSON.stringify({
          AuthFlow: "USER_PASSWORD_AUTH",
          ClientId: COGNITO_CLIENT_ID,
          AuthParameters: { USERNAME: email, PASSWORD: password },
        }),
      });
      const data = await res.json();
      const idToken = data.AuthenticationResult?.IdToken;
      if (!idToken) throw new Error(data.message ?? "Invalid credentials");
      await SecureStore.setItemAsync("cl_id_token", idToken);
      setToken(idToken);
      await loadData(idToken);
    } catch (e: unknown) {
      Alert.alert("Sign In Failed", e instanceof Error ? e.message : "Error");
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    await SecureStore.deleteItemAsync("cl_id_token");
    setToken(null);
    setDoctors([]);
    setAppointments([]);
  }

  async function loadSlots(doc: Doctor) {
    if (!token) return;
    setSelectedDoc(doc);
    const tomorrow = new Date(Date.now() + 86400 * 1000).toISOString().slice(0, 10);
    const data = await api(
      `/doctors/${doc.id}/availability?from=${tomorrow}&to=${tomorrow}&clinicId=${doc.clinicId}`,
      token
    );
    setSlots(data.days?.[0]?.slots ?? []);
  }

  async function bookSlot(startUtc: string) {
    if (!token || !selectedDoc) return;
    try {
      const res = await api("/appointments", token, {
        method: "POST",
        body: JSON.stringify({
          doctorId: selectedDoc.id,
          clinicId: selectedDoc.clinicId,
          startUtc,
        }),
      });
      Alert.alert("Booked", `Status: ${res.appointment.status}`);
      await loadSlots(selectedDoc);
      await loadData(token);
    } catch (e: unknown) {
      Alert.alert("Booking Failed", e instanceof Error ? e.message : "Error");
    }
  }

  async function cancelAppt(id: string) {
    if (!token) return;
    try {
      await api(`/appointments/${id}/cancel`, token, {
        method: "POST",
        body: JSON.stringify({}),
      });
      Alert.alert("Cancelled", "Appointment cancelled");
      await loadData(token);
    } catch (e: unknown) {
      Alert.alert("Error", e instanceof Error ? e.message : "Failed");
    }
  }

  const bg = dark ? "#0B1220" : "#F0FDFA";
  const cardBg = dark ? "#111C33" : "#FFFFFF";
  const borderCol = dark ? "#1E293B" : "#E2E8F0";
  const textCol = dark ? "#F1F5F9" : "#0F172A";
  const mutedCol = dark ? "#94A3B8" : "#475569";

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: bg }]}>
      <StatusBar style={dark ? "light" : "dark"} />
      <View style={styles.banner}>
        <Text style={styles.bannerText}>{EMERGENCY_NOTICE}</Text>
      </View>

      {/* Teal Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>CareLink</Text>
          <Text style={styles.headerSub}>Calm. Clinical. Alive.</Text>
        </View>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <TouchableOpacity
            style={styles.headerBtn}
            onPress={() => setDark((d) => !d)}
            accessibilityLabel="Toggle dark mode"
          >
            <Text style={styles.headerBtnText}>{dark ? "Light" : "Dark"}</Text>
          </TouchableOpacity>
          {token && (
            <TouchableOpacity style={styles.headerBtn} onPress={handleLogout}>
              <Text style={styles.headerBtnText}>Sign Out</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {!token ? (
          <View style={[styles.card, { backgroundColor: cardBg, borderColor: borderCol }]}>
            <Text style={[styles.sectionTitle, { color: textCol }]}>Patient Sign In</Text>
            <TextInput
              style={[styles.input, { color: textCol, borderColor: borderCol }]}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              placeholder="Email"
              placeholderTextColor={mutedCol}
            />
            <TextInput
              style={[styles.input, { color: textCol, borderColor: borderCol }]}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="Password"
              placeholderTextColor={mutedCol}
            />
            <TouchableOpacity style={styles.primaryBtn} onPress={handleLogin}>
              <Text style={styles.primaryBtnText}>Sign In</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {loading && <ActivityIndicator size="large" color="#0E7C86" />}

            {tab === "doctors" ? (
              <View style={[styles.card, { backgroundColor: cardBg, borderColor: borderCol }]}>
                <Text style={[styles.sectionTitle, { color: textCol }]}>Find a Doctor</Text>
                {doctors.map((d) => (
                  <View key={d.id} style={[styles.row, { borderBottomColor: borderCol }]}>
                    <View style={styles.avatar}>
                      <Text style={styles.avatarText}>{getInitials(d.fullName)}</Text>
                    </View>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={[styles.bold, { color: textCol }]}>{d.fullName}</Text>
                      <Text style={[styles.muted, { color: mutedCol }]}>
                        {d.specialization} · {d.city} · ₹{d.feeInr}
                      </Text>
                    </View>
                    <TouchableOpacity style={styles.smallBtn} onPress={() => loadSlots(d)}>
                      <Text style={styles.smallBtnText}>Slots</Text>
                    </TouchableOpacity>
                  </View>
                ))}

                {selectedDoc && (
                  <View style={{ marginTop: 12 }}>
                    <Text style={[styles.bold, { color: textCol }]}>
                      Tomorrow's Slots — {selectedDoc.fullName}
                    </Text>
                    <Text style={[styles.muted, { color: mutedCol }]}>
                      Online payment: Not implemented in this demo
                    </Text>
                    <View style={styles.slotWrap}>
                      {slots.map((s) => (
                        <TouchableOpacity
                          key={s.startUtc}
                          disabled={!s.available}
                          onPress={() => bookSlot(s.startUtc)}
                          style={[
                            styles.slotChip,
                            !s.available && styles.slotDisabled,
                          ]}
                        >
                          <Text style={{ color: s.available ? "#0E7C86" : mutedCol, fontWeight: "600" }}>
                            {s.localTime}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                )}
              </View>
            ) : (
              <View style={[styles.card, { backgroundColor: cardBg, borderColor: borderCol }]}>
                <Text style={[styles.sectionTitle, { color: textCol }]}>My Appointments</Text>
                {appointments.map((a) => {
                  const badge = getStatusColors(a.status, dark);
                  return (
                    <View key={a.id} style={[styles.row, { borderBottomColor: borderCol }]}>
                      <View style={{ flex: 1 }}>
                        <View style={[styles.badge, { backgroundColor: badge.bg }]}>
                          <Text style={[styles.badgeText, { color: badge.text }]}>
                            {a.status.replace(/_/g, " ")}
                          </Text>
                        </View>
                        <Text style={[styles.muted, { color: mutedCol, marginTop: 4 }]}>
                          {new Date(a.startUtc).toLocaleString()} · {a.clinicId}
                        </Text>
                      </View>
                      {["PENDING_CONFIRMATION", "CONFIRMED"].includes(a.status) && (
                        <TouchableOpacity style={styles.dangerBtn} onPress={() => cancelAppt(a.id)}>
                          <Text style={styles.dangerBtnText}>Cancel</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  );
                })}
              </View>
            )}
          </>
        )}
      </ScrollView>

      {token && (
        <View style={[styles.tabBar, { backgroundColor: cardBg, borderTopColor: borderCol }]}>
          <TouchableOpacity
            style={[styles.tabItem, tab === "doctors" && styles.tabActive]}
            onPress={() => setTab("doctors")}
          >
            <Text style={[styles.tabText, tab === "doctors" && styles.tabTextActive]}>
              Doctors
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabItem, tab === "appointments" && styles.tabActive]}
            onPress={() => setTab("appointments")}
          >
            <Text style={[styles.tabText, tab === "appointments" && styles.tabTextActive]}>
              Appointments ({appointments.length})
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  banner: { backgroundColor: "#FEF3C7", padding: 8 },
  bannerText: { fontSize: 11, color: "#78350F", textAlign: "center" },
  header: {
    backgroundColor: "#0E7C86",
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerTitle: { fontSize: 22, fontWeight: "700", color: "#FFFFFF" },
  headerSub: { fontSize: 12, color: "#CCFBF1" },
  headerBtn: {
    minHeight: 44,
    minWidth: 44,
    justifyContent: "center",
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.18)",
  },
  headerBtnText: { color: "#FFFFFF", fontSize: 12, fontWeight: "600" },
  scroll: { padding: 16, gap: 16 },
  card: {
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    gap: 10,
  },
  sectionTitle: { fontSize: 17, fontWeight: "700" },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
  },
  primaryBtn: {
    minHeight: 44,
    backgroundColor: "#0E7C86",
    padding: 14,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 15 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#0E7C86",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: "#FFFFFF", fontWeight: "700", fontSize: 14 },
  bold: { fontWeight: "600", fontSize: 14 },
  muted: { fontSize: 12 },
  smallBtn: {
    minHeight: 44,
    justifyContent: "center",
    backgroundColor: "#0E7C86",
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  smallBtnText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
  badge: { alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  badgeText: { fontSize: 11, fontWeight: "700" },
  dangerBtn: {
    minHeight: 44,
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#FCA5A5",
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  dangerBtnText: { color: "#B91C1C", fontSize: 12, fontWeight: "600" },
  slotWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 },
  slotChip: {
    minHeight: 44,
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: "#0E7C86",
    borderRadius: 10,
    paddingHorizontal: 12,
  },
  slotDisabled: { opacity: 0.4, borderColor: "#CBD5E1" },
  tabBar: {
    flexDirection: "row",
    borderTopWidth: 1,
    padding: 8,
    gap: 8,
  },
  tabItem: {
    flex: 1,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
  },
  tabActive: { backgroundColor: "#CCFBF1" },
  tabText: { fontSize: 13, fontWeight: "600", color: "#64748B" },
  tabTextActive: { color: "#0E7C86" },
});
