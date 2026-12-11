/* "Editing Match 3 · Team 4042" strip at the top of a form opened from the QR Queue. */
import { View } from 'react-native';

import { useTheme } from '@/state/theme';
import { Button } from '@/ui/Buttons';
import { Icon } from '@/ui/Icon';
import { T } from '@/ui/T';
import { radius } from '@/ui/tokens';

export function EditBanner({ title, onCancel }: { title: string; onCancel: () => void }) {
  const { c } = useTheme();
  return (
    <View
      accessibilityRole="summary"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 14,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: c.accent,
        backgroundColor: c.surface,
      }}>
      <View
        style={{
          width: 32,
          height: 32,
          borderRadius: radius.sm,
          backgroundColor: c.surface2,
          borderWidth: 1,
          borderColor: c.border,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Icon name="edit" size={16} color={c.accent} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <T size={14} w={600} numberOfLines={1}>
          {`Editing ${title}`}
        </T>
        <T size={12} color="text2">
          Saving makes a new QR code. Scan it again on the Dashboard.
        </T>
      </View>
      <Button label="Cancel" size="sm" onPress={onCancel} accessibilityLabel="Cancel editing" />
    </View>
  );
}
