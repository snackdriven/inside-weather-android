import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "app.snackdriven.insideweather",
  appName: "Inside Weather",
  webDir: "dist/public",
  // bundledWebRuntime: false,  // default in Cap 6+
  android: {
    allowMixedContent: false,
  },
  plugins: {
    CapacitorSQLite: {
      androidIsEncryption: false,
      androidBiometric: {
        biometricAuth: false,
        biometricTitle: "Biometric Login",
      },
    },
  },
};

export default config;
