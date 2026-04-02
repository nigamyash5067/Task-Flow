import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import Clipboard from '@react-native-clipboard/clipboard';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import { useEncryption } from '../../context/EncryptionContext';
import { getActiveKey, uint8ArrayToHex } from '../../services/encryptionService';
import { SPACING, FONTS } from '../../utils/constants';

const SecurityScreen = () => {
  const { colors } = useTheme();
  const { keyReady, fingerprint, exportKey, importKey, regenerateKey } =
    useEncryption();
  const [importHex, setImportHex] = useState('');
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const handleCopyKey = () => {
    const key = getActiveKey();
    if (!key) {
      Alert.alert('Error', 'No key loaded. Please restart the app.');
      return;
    }
    Clipboard.setString(uint8ArrayToHex(key));
    Alert.alert(
      'Key Copied',
      'Your 64-character hex key is now in your clipboard.\n\nStore it somewhere safe — e.g. a password manager. Without it you cannot read your tasks on another device.'
    );
  };

  const handleSaveFile = async () => {
    setExporting(true);
    try {
      await exportKey();
    } catch (e) {
      Alert.alert('Export Failed', e?.message || 'Could not export key.');
    } finally {
      setExporting(false);
    }
  };

  const handleImport = () => {
    const hex = importHex.trim();
    if (!hex) {
      Alert.alert('Error', 'Paste your 64-character hex key first.');
      return;
    }
    Alert.alert(
      'Import Encryption Key',
      'Importing a new key will make tasks encrypted with your current key unreadable on this device.\n\nOnly proceed if you have exported your old key or are importing from another device.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Import',
          style: 'destructive',
          onPress: async () => {
            setImporting(true);
            try {
              await importKey(hex);
              setImportHex('');
              Alert.alert(
                'Key Imported',
                'Your encryption key has been updated. Tasks encrypted with this key are now readable.'
              );
            } catch (e) {
              Alert.alert('Import Failed', e?.message || 'Invalid key.');
            } finally {
              setImporting(false);
            }
          },
        },
      ]
    );
  };

  const handleRegenerate = () => {
    Alert.alert(
      'Regenerate Encryption Key',
      'WARNING: This will generate a brand-new key.\n\nAll tasks currently encrypted on this device will become permanently unreadable unless you have already exported your current key.\n\nThis cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'I Understand — Regenerate',
          style: 'destructive',
          onPress: async () => {
            try {
              await regenerateKey();
              Alert.alert(
                'New Key Generated',
                'A fresh encryption key has been created. Future tasks will be encrypted with this key.'
              );
            } catch (e) {
              Alert.alert('Error', e?.message || 'Could not regenerate key.');
            }
          },
        },
      ]
    );
  };

  if (!keyReady) {
    return (
      <SafeAreaView style={styles.safe} edges={['bottom']}>
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading encryption key...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Section 1: Status ── */}
        <View style={styles.card}>
          <View style={styles.lockIconWrap}>
            <Ionicons name="lock-closed" size={28} color={colors.primary} />
          </View>
          <Text style={styles.cardTitle}>End-to-End Encryption</Text>
          <View style={styles.statusRow}>
            <Ionicons name="checkmark-circle" size={16} color={colors.success} />
            <Text style={styles.statusText}>Active — All tasks are encrypted</Text>
          </View>
          <View style={styles.fingerprintRow}>
            <Ionicons name="key-outline" size={13} color={colors.textSecondary} />
            <Text style={styles.fingerprintLabel}>Key Fingerprint</Text>
            <Text style={styles.fingerprintValue}>{fingerprint ?? '--------'}</Text>
          </View>
          <Text style={styles.hint}>
            The fingerprint identifies your key without revealing it. If two
            devices show the same fingerprint, they share the same key and can
            read each other's tasks.
          </Text>
        </View>

        {/* ── Section 2: Backup ── */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Backup Your Key</Text>
          <Text style={styles.sectionDesc}>
            Your key is stored only on this device in the Android Keystore / iOS
            Keychain. Export it before switching phones — without it your
            encrypted tasks are unreadable on a new device.
          </Text>
          <View style={styles.buttonRow}>
            <TouchableOpacity
              style={[styles.btn, styles.btnOutline, { flex: 1 }]}
              onPress={handleCopyKey}
            >
              <Ionicons name="copy-outline" size={16} color={colors.primary} />
              <Text style={[styles.btnText, { color: colors.primary }]}>
                Copy Hex
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.btn, styles.btnPrimary, { flex: 1 }]}
              onPress={handleSaveFile}
              disabled={exporting}
            >
              {exporting ? (
                <ActivityIndicator size="small" color="#FFF" />
              ) : (
                <>
                  <Ionicons name="share-outline" size={16} color="#FFF" />
                  <Text style={[styles.btnText, { color: '#FFF' }]}>
                    Save File
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* ── Section 3: Import ── */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Import Key from Another Device</Text>
          <Text style={styles.sectionDesc}>
            Paste the 64-character hex key you exported from your old device.
          </Text>
          <TextInput
            style={[styles.hexInput, { borderColor: colors.border, color: colors.textPrimary, backgroundColor: colors.background }]}
            value={importHex}
            onChangeText={setImportHex}
            placeholder="Paste 64-character hex key here..."
            placeholderTextColor={colors.textTertiary}
            autoCapitalize="none"
            autoCorrect={false}
            multiline
          />
          <TouchableOpacity
            style={[styles.btn, styles.btnOutline]}
            onPress={handleImport}
            disabled={importing}
          >
            {importing ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <>
                <Ionicons name="download-outline" size={16} color={colors.primary} />
                <Text style={[styles.btnText, { color: colors.primary }]}>
                  Import Key
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* ── Section 4: Danger Zone ── */}
        <View style={[styles.section, { borderWidth: 1.5, borderColor: colors.danger + '55' }]}>
          <Text style={[styles.sectionTitle, { color: colors.danger }]}>
            Danger Zone
          </Text>
          <Text style={styles.sectionDesc}>
            Generates a completely new key. All tasks currently encrypted on this
            device will become permanently unreadable.
          </Text>
          <TouchableOpacity
            style={[styles.btn, styles.btnDanger]}
            onPress={handleRegenerate}
          >
            <Ionicons name="warning-outline" size={16} color={colors.danger} />
            <Text style={[styles.btnText, { color: colors.danger }]}>
              Regenerate Key
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const makeStyles = (colors) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.background },
    loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: SPACING.md },
    loadingText: { fontSize: FONTS.sizes.sm, color: colors.textSecondary },
    scroll: { padding: SPACING.md, paddingBottom: SPACING.xl, gap: SPACING.md },

    // Status card
    card: {
      backgroundColor: colors.card,
      borderRadius: 16,
      padding: SPACING.md,
      alignItems: 'center',
      gap: SPACING.sm,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 8,
      elevation: 2,
    },
    lockIconWrap: {
      width: 56,
      height: 56,
      borderRadius: 16,
      backgroundColor: colors.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: SPACING.xs,
    },
    cardTitle: {
      fontSize: FONTS.sizes.md,
      fontWeight: '800',
      color: colors.textPrimary,
    },
    statusRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.xs,
    },
    statusText: {
      fontSize: FONTS.sizes.sm,
      fontWeight: '600',
      color: colors.success,
    },
    fingerprintRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.xs,
      backgroundColor: colors.background,
      borderRadius: 10,
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.sm,
      borderWidth: 1,
      borderColor: colors.border,
    },
    fingerprintLabel: {
      fontSize: FONTS.sizes.sm,
      color: colors.textSecondary,
    },
    fingerprintValue: {
      fontSize: FONTS.sizes.sm,
      fontWeight: '800',
      color: colors.primary,
      letterSpacing: 2,
    },
    hint: {
      fontSize: FONTS.sizes.xs,
      color: colors.textTertiary,
      textAlign: 'center',
      lineHeight: 18,
    },

    // Generic section card
    section: {
      backgroundColor: colors.card,
      borderRadius: 16,
      padding: SPACING.md,
      gap: SPACING.sm,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 8,
      elevation: 2,
    },
    sectionTitle: {
      fontSize: FONTS.sizes.base,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    sectionDesc: {
      fontSize: FONTS.sizes.sm,
      color: colors.textSecondary,
      lineHeight: 19,
    },

    // Buttons
    buttonRow: { flexDirection: 'row', gap: SPACING.sm },
    btn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: SPACING.xs,
      height: 46,
      borderRadius: 12,
      paddingHorizontal: SPACING.md,
    },
    btnPrimary: { backgroundColor: colors.primary },
    btnOutline: { borderWidth: 1.5, borderColor: colors.primary },
    btnDanger: { borderWidth: 1.5, borderColor: colors.danger },
    btnText: { fontSize: FONTS.sizes.sm, fontWeight: '700' },

    // Hex input
    hexInput: {
      borderRadius: 12,
      borderWidth: 1.5,
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.sm,
      fontSize: FONTS.sizes.xs,
      minHeight: 80,
      textAlignVertical: 'top',
    },
  });

export default SecurityScreen;
