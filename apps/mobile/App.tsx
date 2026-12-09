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
import {
  enqueueOfflineAction,
  flushOfflineQueue,
  type OfflineAction,
} from "./src/offlineQueue";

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

export default function App() {
  const [token, setToken] = useState<string | null>(null);
  const [email, setEmail] = useState("patient.one@carelink.demo");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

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
      const res = await fetch(
        `https://cognito-idp.${AWS_REGION}.amazonaws.com/`,
        {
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
        }
      );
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
    const tomorrow = new Date(Date.now() + 86400 * 1000)
      .toISOString()
      .slice(0, 10);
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

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
      <View style={styles.banner}>
        <Text style={styles.bannerText}>{EMERGENCY_NOTICE}</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>CareLink (Demo)</Text>

        {!token ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Patient Sign In</Text>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              placeholder="Email"
            />
            <TextInput
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="Password"
            />
            <TouchableOpacity style={styles.primaryBtn} onPress={handleLogin}>
              <Text style={styles.primaryBtnText}>Sign In</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <TouchableOpacity style={styles.secondaryBtn} onPress={handleLogout}>
              <Text style={styles.secondaryBtnText}>Sign Out</Text>
            </TouchableOpacity>

            {loading && <ActivityIndicator size="large" color="#0d9488" />}

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Doctors</Text>
              {doctors.map((d) => (
                <View key={d.id} style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.bold}>{d.fullName}</Text>
                    <Text style={styles.muted}>
                      {d.specialization} · {d.city} · ₹{d.feeInr}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.smallBtn}
                    onPress={() => loadSlots(d)}
                  >
                    <Text style={styles.smallBtnText}>Slots</Text>
                  </TouchableOpacity>
                </View>
              ))}

              {selectedDoc && (
                <View style={{ marginTop: 12 }}>
                  <Text style={styles.bold}>
                    Tomorrow's Slots — {selectedDoc.fullName}
                  </Text>
                  <Text style={styles.muted}>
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
                        <Text>{s.localTime}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              )}
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>My Appointments</Text>
              {appointments.map((a) => (
                <View key={a.id} style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.bold}>{a.status}</Text>
                    <Text style={styles.muted}>
                      {new Date(a.startUtc).toLocaleString()} · {a.clinicId}
                    </Text>
                  </View>
                  {["PENDING_CONFIRMATION", "CONFIRMED"].includes(a.status) && (
                    <TouchableOpacity
                      style={styles.dangerBtn}
                      onPress={() => cancelAppt(a.id)}
                    >
                      <Text style={styles.dangerBtnText}>Cancel</Text>
                    </TouchableOpacity>
                  )}
                </View>
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f8fafc" },
  banner: { backgroundColor: "#fef3c7", padding: 8 },
  bannerText: { fontSize: 11, color: "#78350f", textAlign: "center" },
  scroll: { padding: 16, gap: 16 },
  title: { fontSize: 24, fontWeight: "700", color: "#0f172a" },
  card: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    gap: 10,
  },
  sectionTitle: { fontSize: 16, fontWeight: "600", color: "#0f172a" },
  input: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
  },
  primaryBtn: {
    backgroundColor: "#0d9488",
    padding: 14,
    borderRadius: 8,
    alignItems: "center",
  },
  primaryBtnText: { color: "#fff", fontWeight: "600" },
  secondaryBtn: {
    alignSelf: "flex-end",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#cbd5e1",
  },
  secondaryBtnText: { color: "#334155", fontSize: 13 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
  },
  bold: { fontWeight: "600", color: "#0f172a" },
  muted: { fontSize: 12, color: "#64748b" },
  smallBtn: {
    backgroundColor: "#0d9488",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  smallBtnText: { color: "#fff", fontSize: 12, fontWeight: "600" },
  dangerBtn: {
    borderWidth: 1,
    borderColor: "#fca5a5",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  dangerBtnText: { color: "#b91c1c", fontSize: 12 },
  slotWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 },
  slotChip: {
    borderWidth: 1,
    borderColor: "#0d9488",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  slotDisabled: { opacity: 0.4, borderColor: "#cbd5e1" },
});
