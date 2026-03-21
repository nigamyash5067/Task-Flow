import { useEffect } from 'react';
import { Alert } from 'react-native';
import * as Updates from 'expo-updates';

const useAppUpdates = () => {
  useEffect(() => {
    // Only check for updates in production (not in Expo Go dev mode)
    if (!__DEV__) {
      checkForUpdates();
    }
  }, []);

  const checkForUpdates = async () => {
    try {
      const update = await Updates.checkForUpdateAsync();
      if (update.isAvailable) {
        await Updates.fetchUpdateAsync();
        Alert.alert(
          'Update Available',
          'A new version of TaskFlow has been downloaded. Restart to apply it.',
          [
            { text: 'Later', style: 'cancel' },
            {
              text: 'Restart Now',
              onPress: async () => {
                await Updates.reloadAsync();
              },
            },
          ]
        );
      }
    } catch {
      // Silently ignore — OTA updates are non-critical
    }
  };
};

export default useAppUpdates;
