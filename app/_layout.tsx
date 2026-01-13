import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';
import { ThemeProvider as AppThemeProvider, useTheme } from '../context/ThemeContext';

export default function RootLayoutWrapper() {
  return (
    <AppThemeProvider>
      <RootLayout />
    </AppThemeProvider>
  );
}

function RootLayout() {
  const colorScheme = useColorScheme();
  const { theme } = useTheme();

  return (
    <ThemeProvider value={theme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
      </Stack>
      <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
    </ThemeProvider>
  );
}
