import { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
// In Expo Go, metro.config.js redirects this to src/mocks/google-signin.js (no-op).
// In production EAS builds, the real native module is used.
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import InputField from '../../components/InputField';
import CustomButton from '../../components/CustomButton';
import { SPACING, FONTS } from '../../utils/constants';

const WEB_CLIENT_ID = '94928985789-3mvgaobv8u71g8jcsag3ehe17dokitoa.apps.googleusercontent.com';

// configure() is a no-op in the mock, so safe to call unconditionally
GoogleSignin.configure({ webClientId: WEB_CLIENT_ID, offlineAccess: false });

const LoginScreen = ({ navigation }) => {
  const { login, loginWithGoogle, continueAsGuest } = useAuth();
  const { colors } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errors, setErrors] = useState({});

  const styles = useMemo(() => makeStyles(colors), [colors]);

  const handleGoogleSignIn = async () => {
    if (__DEV__) {
      Alert.alert('Not Available', 'Google Sign-In is only available in the production app, not Expo Go.');
      return;
    }
    setGoogleLoading(true);
    try {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      await GoogleSignin.signOut();
      const response = await GoogleSignin.signIn();
      if (response.type === 'cancelled') return;
      const idToken = response.data?.idToken;
      if (!idToken) throw new Error('No ID token received');
      await loginWithGoogle(idToken);
    } catch (err) {
      console.error('Google Sign-In error:', err?.code, err?.message);
      Alert.alert('Google Sign-In Failed', err?.message || 'Please try again.');
    } finally {
      setGoogleLoading(false);
    }
  };

  const validate = () => {
    const newErrors = {};
    if (!email.trim()) newErrors.email = 'Email is required';
    else if (!/\S+@\S+\.\S+/.test(email)) newErrors.email = 'Enter a valid email';
    if (!password) newErrors.password = 'Password is required';
    else if (password.length < 6) newErrors.password = 'Password must be at least 6 characters';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleLogin = async () => {
    if (!validate()) return;
    setLoading(true);
    try {
      await login(email.trim(), password);
    } catch (err) {
      if (err.code === 'auth/user-not-found') {
        Alert.alert(
          'Account Not Found',
          'No account exists for this email. Would you like to create one?',
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Sign Up',
              onPress: () => navigation.navigate('SignUp', { initialEmail: email.trim() }),
            },
          ]
        );
      } else if (err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        Alert.alert('Login Failed', 'Incorrect password. Please try again.');
      } else if (err.code === 'auth/too-many-requests') {
        Alert.alert('Login Failed', 'Too many attempts. Please try again later.');
      } else {
        Alert.alert('Login Failed', 'Something went wrong. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.logoWrapper}>
            <Ionicons name="checkmark-done" size={28} color="#FFFFFF" />
          </View>
          <Text style={styles.appName}>TaskFlow</Text>
          <Text style={styles.tagline}>Stay organized, stay ahead</Text>
        </View>

        {/* Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Welcome back</Text>
          <Text style={styles.cardSubtitle}>Sign in to continue</Text>

          <InputField
            label="Email"
            placeholder="you@example.com"
            value={email}
            onChangeText={(t) => { setEmail(t); setErrors((e) => ({ ...e, email: '' })); }}
            keyboardType="email-address"
            icon="mail-outline"
            error={errors.email}
          />
          <InputField
            label="Password"
            placeholder="Your password"
            value={password}
            onChangeText={(t) => { setPassword(t); setErrors((e) => ({ ...e, password: '' })); }}
            secureTextEntry
            icon="lock-closed-outline"
            error={errors.password}
          />

          <CustomButton title="Sign In" onPress={handleLogin} loading={loading} style={styles.signInBtn} />

          <View style={styles.dividerRow}>
            <View style={styles.divider} />
            <Text style={styles.dividerText}>or continue with</Text>
            <View style={styles.divider} />
          </View>

          <TouchableOpacity
            style={[styles.googleBtn, googleLoading && styles.googleBtnDisabled]}
            onPress={handleGoogleSignIn}
            disabled={googleLoading}
            activeOpacity={0.75}
          >
            <Ionicons name="logo-google" size={18} color="#DB4437" />
            <Text style={styles.googleText}>
              {googleLoading ? 'Signing in...' : 'Continue with Google'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Bottom actions */}
        <View style={styles.bottom}>
          <TouchableOpacity style={styles.guestBtn} onPress={continueAsGuest} activeOpacity={0.7}>
            <Ionicons name="person-outline" size={14} color={colors.textSecondary} />
            <Text style={styles.guestText}>Continue as Guest</Text>
          </TouchableOpacity>

          <View style={styles.footer}>
            <Text style={styles.footerText}>Don't have an account? </Text>
            <TouchableOpacity onPress={() => navigation.navigate('SignUp')}>
              <Text style={styles.footerLink}>Sign Up</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const makeStyles = (colors) => StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
    paddingHorizontal: SPACING.md,
    justifyContent: 'center',
    gap: SPACING.md,
  },
  header: {
    alignItems: 'center',
    gap: SPACING.xs,
  },
  logoWrapper: {
    width: 60,
    height: 60,
    borderRadius: 18,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.xs,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
  appName: {
    fontSize: FONTS.sizes.xl,
    fontWeight: '800',
    color: colors.textPrimary,
    letterSpacing: -0.5,
  },
  tagline: {
    fontSize: FONTS.sizes.xs,
    color: colors.textSecondary,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: SPACING.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 4,
  },
  cardTitle: {
    fontSize: FONTS.sizes.lg,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: 2,
  },
  cardSubtitle: {
    fontSize: FONTS.sizes.xs,
    color: colors.textSecondary,
    marginBottom: SPACING.sm,
  },
  signInBtn: {
    marginTop: SPACING.xs,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: SPACING.sm,
    gap: SPACING.sm,
  },
  divider: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  dividerText: {
    fontSize: FONTS.sizes.xs,
    color: colors.textTertiary,
    fontWeight: '500',
  },
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    height: 46,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.white,
  },
  googleBtnDisabled: {
    opacity: 0.5,
  },
  googleText: {
    fontSize: FONTS.sizes.sm,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  bottom: {
    alignItems: 'center',
    gap: SPACING.sm,
  },
  guestBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    width: '100%',
    paddingVertical: SPACING.sm,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderStyle: 'dashed',
  },
  guestText: {
    fontSize: FONTS.sizes.sm,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  footerText: {
    fontSize: FONTS.sizes.sm,
    color: colors.textSecondary,
  },
  footerLink: {
    fontSize: FONTS.sizes.sm,
    fontWeight: '700',
    color: colors.primary,
  },
});

export default LoginScreen;
