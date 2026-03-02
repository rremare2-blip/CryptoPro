export default {
  expo: {
    name: "StreamDB",
    slug: "streamdb",
    scheme: "streamdb",

    extra: {
      supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
      supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
    },

    plugins: ["expo-router"],
  },
};
