import { Alert, Platform } from 'react-native';

type Button = { text?: string; style?: 'default' | 'cancel' | 'destructive'; onPress?: () => void };

type Browser = { alert: (message: string) => void; confirm: (message: string) => boolean };

// On phones, Alert.alert shows a pop-up with buttons. In a web browser it does nothing,
// so for the web version swap in the browser's own message and OK/Cancel boxes.
export function installWebAlerts() {
  if (Platform.OS !== 'web') return;
  const browser = globalThis as unknown as Browser;

  Alert.alert = (title: string, message?: string, buttons?: Button[]) => {
    const text = [title, message].filter(Boolean).join('\n\n');
    const all = buttons ?? [];
    const cancel = all.find((button) => button.style === 'cancel');
    const actions = all.filter((button) => button.style !== 'cancel');

    // A plain message, or a message with a single button: show it, then carry on.
    if (all.length <= 1) {
      browser.alert(text);
      all[0]?.onPress?.();
      return;
    }

    // A choice: ask about each action in turn and run the first one the person agrees to.
    for (const action of actions) {
      const question = actions.length === 1 ? text : `${text}\n\n${action.text ?? 'OK'}?`;
      if (browser.confirm(question)) {
        action.onPress?.();
        return;
      }
    }
    cancel?.onPress?.();
  };
}
