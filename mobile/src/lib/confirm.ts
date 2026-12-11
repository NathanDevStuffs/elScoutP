import { Alert, Platform } from 'react-native';

/** "Are you sure?" with Cancel / <action>. Resolves true if they confirm. */
export function confirmAsync(title: string, message: string, action = 'Delete', destructive = true): Promise<boolean> {
  if (Platform.OS === 'web') {
    // Alert has no buttons in a browser, so use the browser's own confirm box.
    const ask = (globalThis as { confirm?: (msg: string) => boolean }).confirm;
    return Promise.resolve(ask ? ask(`${title}\n\n${message}`) : true);
  }
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        { text: action, style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}
