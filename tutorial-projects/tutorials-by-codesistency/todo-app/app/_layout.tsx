import { ThemeProvider } from "@/hooks/useTheme";
import { Stack } from "expo-router";
import { TodoContextProvider } from "./context/todoContext";

export default function RootLayout() {
  return (
    <ThemeProvider>
      <TodoContextProvider>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" />
        </Stack>
      </TodoContextProvider>
    </ThemeProvider>
  );
}
