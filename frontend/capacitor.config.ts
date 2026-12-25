// Capacitor configuration for packaging Socratic AI as a standalone Android application.
// After running a static SPA build into `dist/client`, run:
//   npm install -D @capacitor/cli && npm install @capacitor/core @capacitor/android
//   npx cap add android && npx cap sync && npx cap open android
const config = {
  appId: "edu.socraticai.app",
  appName: "Socratic AI",
  webDir: "dist/client",
  server: {
    androidScheme: "https",
    cleartext: false,
  },
  android: {
    backgroundColor: "#070D1C",
  },
};

export default config;
