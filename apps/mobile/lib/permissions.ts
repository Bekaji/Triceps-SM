import { Camera } from "expo-camera";
import { requestRecordingPermissionsAsync } from "expo-audio";
import { Linking } from "react-native";

export type Capture = "video" | "voice";
export type PermissionResult = "granted" | "denied" | "blocked";

/**
 * Ask for camera and microphone at the moment the user taps Record, never at
 * launch. iOS and Android only show the system prompt once; after a "Don't
 * allow" the user has to change it in Settings, so we say so and link there.
 */
export async function ensureCapturePermission(kind: Capture): Promise<PermissionResult> {
  const mic = await requestRecordingPermissionsAsync();
  if (!mic.granted) return mic.canAskAgain ? "denied" : "blocked";
  if (kind === "voice") return "granted";

  const cam = await Camera.requestCameraPermissionsAsync();
  if (!cam.granted) return cam.canAskAgain ? "denied" : "blocked";
  return "granted";
}

export const openAppSettings = () => Linking.openSettings();
