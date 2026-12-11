import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Image,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { decode } from 'base64-arraybuffer';
import { supabase } from '../services/supabase';
import { ritmaTheme } from '../theme/ritmaTheme';

export default function EditProfileScreen({ navigation }: any) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [userId, setUserId] = useState<string | null>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  const showMessage = (title: string, message: string, onOk?: () => void) => {
    if (Platform.OS === 'web') {
      window.alert(`${title}\n\n${message}`);
      if (onOk) onOk();
    } else {
      Alert.alert(title, message, [{ text: 'OK', onPress: onOk }]);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      setUserId(user.id);
      setEmail(user.email || '');

      const { data, error } = await supabase
        .from('profiles')
        .select('full_name, avatar_url')
        .eq('id', user.id)
        .single();

      if (error && error.code !== 'PGRST116') throw error;

      if (data) {
        setFullName(data.full_name || '');
        setAvatarUrl(data.avatar_url);
      }
    } catch (error) {
      console.log('Erro ao carregar perfil:', error);
    } finally {
      setLoading(false);
    }
  };

  // --- ABRIR GALERIA ---
  const pickImage = async () => {
    if (Platform.OS !== 'web') {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        showMessage('Permissão necessária', 'Precisamos acessar sua galeria para trocar a foto.');
        return;
      }
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.6,
      base64: true,
    });

    if (!result.canceled && result.assets && result.assets.length > 0) {
      const asset = result.assets[0];
      uploadImage(asset.uri, asset.base64);
    }
  };

  // --- UPLOAD SUPORTANDO BASE64 (MOBILE) E ARRAYBUFFER VIA FETCH (WEB) ---
  const uploadImage = async (uri: string, base64?: string | null) => {
    if (!userId) return;

    try {
      setUploading(true);

      let fileBody: ArrayBuffer;
      if (base64) {
        fileBody = decode(base64);
      } else {
        const response = await fetch(uri);
        fileBody = await response.arrayBuffer();
      }

      const fileName = `${userId}/${Date.now()}.png`;

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(fileName, fileBody, {
          contentType: 'image/png',
          upsert: true,
        });

      if (uploadError) throw uploadError;

      const { data } = supabase.storage.from('avatars').getPublicUrl(fileName);
      setAvatarUrl(`${data.publicUrl}?t=${Date.now()}`);
    } catch (error: any) {
      showMessage(
        'Erro no upload',
        error.message || 'Verifique se o bucket "avatars" está criado como público no Supabase.'
      );
      console.log('Erro upload avatar:', error);
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    const cleanName = fullName.trim();
    if (!cleanName) {
      showMessage('Nome obrigatório', 'Informe seu nome completo antes de salvar.');
      return;
    }
    if (!userId) return;

    try {
      setSaving(true);

      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: cleanName,
          avatar_url: avatarUrl,
          updated_at: new Date().toISOString(),
        })
        .eq('id', userId);

      if (error) throw error;

      showMessage('Perfil atualizado', 'Suas informações foram salvas com sucesso.', () =>
        navigation.goBack()
      );
    } catch (error: any) {
      showMessage('Erro ao salvar', error.message || 'Não foi possível atualizar seu perfil.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={ritmaTheme.colors.forest} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor={ritmaTheme.colors.background} />

      {/* TOP BAR */}
      <View style={styles.topBar}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
          activeOpacity={0.8}
        >
          <Ionicons name="arrow-back" size={20} color={ritmaTheme.colors.textPrimary} />
        </TouchableOpacity>

        <View style={styles.brandRow}>
          <View style={styles.brandMark}>
            <Ionicons name="flash" size={14} color={ritmaTheme.colors.lime} />
          </View>
          <Text style={styles.brandText}>ritma.</Text>
        </View>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.headerSection}>
            <Text style={styles.overline}>SUA CONTA</Text>
            <Text style={styles.title}>Editar perfil</Text>
            <Text style={styles.subtitle}>Atualize sua foto e nome de exibição.</Text>
          </View>

          {/* AVATAR */}
          <View style={styles.avatarArea}>
            <TouchableOpacity onPress={pickImage} disabled={uploading} activeOpacity={0.85}>
              <View style={styles.avatarContainer}>
                {uploading ? (
                  <ActivityIndicator color={ritmaTheme.colors.forest} />
                ) : avatarUrl ? (
                  <Image source={{ uri: avatarUrl }} style={styles.avatar} />
                ) : (
                  <Ionicons name="person-outline" size={42} color={ritmaTheme.colors.forest} />
                )}

                <View style={styles.editBadge}>
                  <Ionicons name="camera" size={16} color={ritmaTheme.colors.textOnLime} />
                </View>
              </View>
            </TouchableOpacity>
            <Text style={styles.changePhotoText}>
              {uploading ? 'Enviando foto...' : 'Toque para alterar a foto'}
            </Text>
          </View>

          {/* FORMULÁRIO */}
          <View style={styles.form}>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Nome completo</Text>
              <View style={styles.inputWrapper}>
                <Ionicons
                  name="person-outline"
                  size={18}
                  color={ritmaTheme.colors.textMuted}
                  style={styles.inputIcon}
                />
                <TextInput
                  style={styles.input}
                  value={fullName}
                  onChangeText={setFullName}
                  placeholder="Seu nome"
                  placeholderTextColor={ritmaTheme.colors.textMuted}
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>E-mail</Text>
              <View style={[styles.inputWrapper, styles.disabledInput]}>
                <Ionicons
                  name="mail-outline"
                  size={18}
                  color={ritmaTheme.colors.textMuted}
                  style={styles.inputIcon}
                />
                <Text style={styles.disabledEmailText} numberOfLines={1}>
                  {email}
                </Text>
                <Ionicons
                  name="lock-closed-outline"
                  size={16}
                  color={ritmaTheme.colors.textMuted}
                  style={styles.lockIcon}
                />
              </View>
            </View>
          </View>

          <TouchableOpacity
            style={[styles.saveBtn, (saving || uploading) && styles.saveBtnDisabled]}
            onPress={handleSave}
            disabled={saving || uploading}
            activeOpacity={0.88}
          >
            {saving ? (
              <ActivityIndicator color={ritmaTheme.colors.textOnLime} />
            ) : (
              <>
                <Text style={styles.saveBtnText}>Salvar alterações</Text>
                <Ionicons name="checkmark" size={20} color={ritmaTheme.colors.textOnLime} />
              </>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: ritmaTheme.colors.background,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: ritmaTheme.colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // TOP BAR
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: ritmaTheme.spacing.lg,
    paddingVertical: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: ritmaTheme.radius.pill,
    backgroundColor: ritmaTheme.colors.surface,
    borderWidth: 1,
    borderColor: ritmaTheme.colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  brandMark: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: ritmaTheme.colors.forest,
    justifyContent: 'center',
    alignItems: 'center',
  },
  brandText: {
    fontSize: 20,
    fontWeight: '900',
    color: ritmaTheme.colors.textPrimary,
    letterSpacing: -0.5,
  },

  content: {
    paddingHorizontal: ritmaTheme.spacing.lg,
    paddingBottom: 40,
  },
  headerSection: {
    marginTop: 8,
    marginBottom: 24,
  },
  overline: {
    fontSize: 11,
    fontWeight: '700',
    color: ritmaTheme.colors.textMuted,
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  title: {
    fontSize: 30,
    fontWeight: '800',
    color: ritmaTheme.colors.textPrimary,
    letterSpacing: -0.6,
  },
  subtitle: {
    fontSize: 14,
    color: ritmaTheme.colors.textSecondary,
    marginTop: 2,
  },

  // AVATAR
  avatarArea: {
    alignItems: 'center',
    marginBottom: 28,
  },
  avatarContainer: {
    width: 112,
    height: 112,
    borderRadius: 32,
    backgroundColor: ritmaTheme.colors.surfaceTint,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: ritmaTheme.colors.borderStrong,
    position: 'relative',
  },
  avatar: {
    width: 106,
    height: 106,
    borderRadius: 29,
  },
  editBadge: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    backgroundColor: ritmaTheme.colors.lime,
    width: 34,
    height: 34,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: ritmaTheme.colors.background,
  },
  changePhotoText: {
    color: ritmaTheme.colors.forest,
    marginTop: 12,
    fontWeight: '700',
    fontSize: 13,
  },

  // FORM
  form: {
    gap: 18,
  },
  inputGroup: {},
  label: {
    color: ritmaTheme.colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 8,
    marginLeft: 2,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ritmaTheme.colors.surface,
    borderRadius: ritmaTheme.radius.md,
    borderWidth: 1,
    borderColor: ritmaTheme.colors.border,
    ...ritmaTheme.shadows.card,
  },
  inputIcon: {
    marginLeft: 14,
    marginRight: 10,
  },
  input: {
    flex: 1,
    color: ritmaTheme.colors.textPrimary,
    paddingVertical: 15,
    paddingRight: 14,
    fontSize: 15,
  },
  disabledInput: {
    backgroundColor: ritmaTheme.colors.surfaceMuted,
    paddingVertical: 15,
  },
  disabledEmailText: {
    flex: 1,
    color: ritmaTheme.colors.textSecondary,
    fontSize: 15,
  },
  lockIcon: {
    marginRight: 14,
  },

  saveBtn: {
    backgroundColor: ritmaTheme.colors.lime,
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: ritmaTheme.radius.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 32,
  },
  saveBtnDisabled: {
    opacity: 0.65,
  },
  saveBtnText: {
    color: ritmaTheme.colors.textOnLime,
    fontWeight: '800',
    fontSize: 16,
  },
});