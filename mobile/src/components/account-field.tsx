import { useTranslation } from 'react-i18next';
import { TextInput, View } from 'react-native';
import { Copy, palette, ui } from './daily-ui';
export function AccountField({
  kind,
  value,
  onChange,
  disabled = false,
  confirmation = false,
  newPassword = false,
}: {
  kind: 'email' | 'password';
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  confirmation?: boolean;
  newPassword?: boolean;
}) {
  const { t } = useTranslation();
  const label = t(`account.${confirmation ? 'confirmPassword' : kind}`);
  return (
    <View style={ui.section}>
      <Copy>{label}</Copy>
      <TextInput
        accessibilityLabel={label}
        editable={!disabled}
        value={value}
        onChangeText={onChange}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType={kind === 'email' ? 'email-address' : 'default'}
        autoComplete={
          kind === 'email'
            ? 'email'
            : confirmation || newPassword
              ? 'new-password'
              : 'current-password'
        }
        secureTextEntry={kind === 'password'}
        style={{
          borderWidth: 1,
          borderColor: palette.line,
          borderRadius: 14,
          padding: 16,
          minHeight: 54,
          color: palette.ink,
          fontSize: 16,
        }}
      />
    </View>
  );
}
