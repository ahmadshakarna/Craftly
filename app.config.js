/** Maps keys are native build credentials restricted by package and signing fingerprint. */
module.exports = ({ config }) => {
  const androidKey = process.env.GOOGLE_MAPS_ANDROID_API_KEY?.trim();
  return {
    ...config,
    plugins: [
      ...(config.plugins ?? []),
      ...(androidKey
        ? [["react-native-maps", { androidGoogleMapsApiKey: androidKey }]]
        : []),
    ],
    extra: { ...config.extra, androidMapsConfigured: !!androidKey },
  };
};
