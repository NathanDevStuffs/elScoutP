/* Draws the right control for a field from src/config/game.ts. */
import { View } from 'react-native';

import type { Field } from '@/config/game';
import { optionsOf, type FieldValue } from '@/lib/records';
import { ChoiceGroup, MultiGroup, RatingGroup, Stepper, YesNo } from '@/ui/Choice';
import { FieldBlock, FieldLabel, Input } from '@/ui/Field';

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function FieldControl({
  field,
  value,
  onChange,
  otherText,
  onOtherText,
  disabled,
  showPoints,
}: {
  field: Field;
  value: FieldValue | undefined;
  onChange: (v: FieldValue | undefined) => void;
  otherText?: string;
  onOtherText?: (t: string) => void;
  /** Dimmed and not tappable (website `.is-dimmed`). */
  disabled?: boolean;
  /** Show "6 pts" style badges on scoring fields (match form). */
  showPoints?: boolean;
}) {
  const pts = showPoints && 'points' in field && field.points ? plural(field.points, 'pt') : undefined;
  const badge = field.badge ?? pts;
  const badgeMono = field.badge ? field.badgeMono : true;

  let control;
  switch (field.type) {
    case 'text':
      control = (
        <FieldBlock label={field.label} badge={badge} badgeMono={badgeMono}>
          <Input
            value={typeof value === 'string' ? value : ''}
            onChangeText={(t) => onChange(t)}
            placeholder={field.placeholder}
            accessibilityLabel={field.label}
            autoComplete="off"
          />
        </FieldBlock>
      );
      break;
    case 'choice': {
      const opts = optionsOf(field);
      control = (
        <FieldBlock label={field.label} badge={badge} badgeMono={badgeMono}>
          <ChoiceGroup
            label={field.label}
            options={opts}
            value={typeof value === 'string' ? value : undefined}
            onChange={onChange}
            columns={field.columns ?? (field.style === 'seg' ? opts.length : 2)}
            mono={field.mono}
            otherOption={field.otherOption}
            otherText={otherText}
            onOtherText={onOtherText}
            otherPlaceholder={field.otherPlaceholder}
          />
        </FieldBlock>
      );
      break;
    }
    case 'multi':
      control = (
        <FieldBlock label={field.label} badge={badge} badgeMono={badgeMono}>
          <MultiGroup
            label={field.label}
            options={optionsOf(field)}
            values={Array.isArray(value) ? value : []}
            onChange={onChange}
            columns={field.columns ?? 2}
            exclusive={field.exclusive}
          />
        </FieldBlock>
      );
      break;
    case 'rating':
      control = (
        <FieldBlock label={field.label} badge={badge} badgeMono={badgeMono}>
          <RatingGroup
            label={field.label}
            max={field.max ?? 5}
            value={typeof value === 'number' ? value : undefined}
            onChange={onChange}
          />
        </FieldBlock>
      );
      break;
    case 'bool':
      control = (
        <FieldBlock label={field.label} badge={badge} badgeMono={badgeMono}>
          <YesNo label={field.label} value={typeof value === 'boolean' ? value : undefined} onChange={onChange} />
        </FieldBlock>
      );
      break;
    case 'count':
      control = (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <FieldLabel label={field.label} badge={badge} badgeMono={badgeMono} />
          </View>
          <Stepper label={field.label} value={typeof value === 'number' ? value : 0} onChange={onChange} max={field.max} />
        </View>
      );
      break;
  }

  if (!disabled) return control;
  return (
    <View style={{ opacity: 0.45 }} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {control}
    </View>
  );
}
