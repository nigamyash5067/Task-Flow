import React, { useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider } from './src/context/AuthContext';
import { ThemeProvider } from './src/context/ThemeContext';
import RootNavigator from './src/navigation/RootNavigator';
import { COLORS } from './src/utils/constants';
import { requestPermissions, setupAndroidChannel } from './src/services/notificationService';

export default function App() {
  useEffect(() => {
    requestPermissions();
    setupAndroidChannel();
  }, []);

  return (
    <SafeAreaProvider>
      <ThemeProvider>
      <AuthProvider>
        <NavigationContainer>
          <StatusBar style="dark" backgroundColor={COLORS.background} />
          <RootNavigator />
        </NavigationContainer>
      </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
