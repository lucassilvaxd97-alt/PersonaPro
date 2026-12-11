import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  ScrollView,
  Image,
  Platform,
  StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { decode } from 'base64-arraybuffer';
import { supabase } from '../services/supabase';
import { ritmaTheme } from '../theme/ritmaTheme';

type GenderOption = 'masculino' | 'feminino' | 'outro';

const GENDER_OPTIONS: { value: GenderOption; label: string }[] = [
  { value: 'masculino', label: 'Masculino' },
  { value: 'feminino', label: 'Feminino' },
  { value: 'outro', label: 'Outro' },
];

export default function DadosPessoaisScreen({ navigation }: any) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [nome, setNome] = useState('');
  const [sexo, setSexo] = useState<GenderOption | ''>('');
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

  const fetchUserData = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      setEmail(user.email || '');

      const { data: profile } = await supabase
        .from('profiles')
        .select('full_name, gender, avatar_url')
        .eq('id', user.id)
        .single();

      if (profile) {
        setNome(profile.full_name || '');
        setSexo((profile.gender as GenderOption) || '');
        setAvatarUrl(profile.avatar_url || null);
      }
    } catch (error) {
      console.log('Erro ao buscar dados pessoais:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUserData();
  }, []);

  // --- UPLOAD COMPATÍVEL COM WEB E MOBILE ---
  const uploadAvatar = async (uri: string, base64?: string | null) => {
    try {
      setUploading(true);
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      let fileBody: ArrayBuffer;
      if (base64) {
        fileBody = decode(base64);
      } else {
        const response = await fetch(uri);
        fileBody = await response.arrayBuffer();
      }

      const fileName = `${user.id}/${Date.now()}.png`;

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(fileName, fileBody, {
          contentType: 'image/png',
          upsert: true,
        });

      if (uploadError) throw uploadError;

      const {
        data: { publicUrl },
      } = supabase.storage.from('avatars').getPublicUrl(fileName);

      const bustedUrl = `${publicUrl}?t=${Date.now()}`;

      const { error: updateError } = await supabase
        .from('profiles')
        .update({
          avatar_url: bustedUrl,
          updated_at: new Date().toISOString(),
        })
        .eq('id', user.id);

      if (updateError) throw updateError;

      setAvatarUrl(bustedUrl);
      showMessage('Foto atualizada', 'Sua foto de perfil foi salva com sucesso.');
    } catch (error: any) {
      console.error('Erro no upload:', error);
      showMessage(
        'Erro no upload',
        error.message || 'Certifique-se de que o bucket "avatars" está público no Supabase.'
      );
    } finally {
      setUploading(false);
    }
  };

  const pickImage = async () => {
    if (Platform.OS !== 'web') {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        showMessage('Permissão necessária', 'Precisamos de permissão para acessar suas fotos.');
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
      uploadAvatar(asset.uri, asset.base64);
    }
  };

  const handleSave = async () => {
    const cleanName = nome.trim();
    if (!cleanName) {
      showMessage('Nome obrigatório', 'Informe seu nome antes de salvar.');
      return;
    }

    setSaving(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: cleanName,
          gender: sexo || null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', user.id);

      if (error) throw error;

      showMessage('Dados salvos', 'Suas informações pessoais foram atualizadas.', () =>
        navigation.goBack()
      );
    } catch (error: any) {
      showMessage('Erro ao salvar', error.message || 'Falha ao atualizar os dados.');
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
          style={styles.backButton}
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

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.headerSection}>
          <Text style={styles.overline}>PREFERÊNCIAS</Text>
          <Text style={styles.title}>Dados pessoais</Text>
          <Text style={styles.subtitle}>Gerencie seu nome, foto e identificação.</Text>
        </View>

        {/* FOTO DE PERFIL */}
        <View style={styles.photoSection}>
          <TouchableOpacity
            style={styles.avatarWrapper}
            onPress={pickImage}
            disabled={uploading}
            activeOpacity={0.85}
          >
            {uploading ? (
              <View style={[styles.avatar, styles.avatarLoading]}>
                <ActivityIndicator color={ritmaTheme.colors.forest} />
              </View>
            ) : avatarUrl ? (
              <Image source={{ uri: avatarUrl }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.avatarPlaceholder]}>
                <Ionicons name="person-outline" size={38} color={ritmaTheme.colors.forest} />
              </View>
            )}

            <View style={styles.cameraBtn}>
              <Ionicons name="camera" size={16} color={ritmaTheme.colors.textOnLime} />
            </View>
          </TouchableOpacity>
          <Text style={styles.photoTip}>
            {uploading ? 'Enviando foto...' : 'Toque para alterar sua foto'}
          </Text>
        </View>

        {/* CAMPOS */}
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
            />
          </View>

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
              value={nome}
              onChangeText={setNome}
              placeholder="Ex: Lucas Nunes"
              placeholderTextColor={ritmaTheme.colors.textMuted}
            />
          </View>

          <Text style={styles.label}>Sexo</Text>
          <View style={styles.genderRow}>
            {GENDER_OPTIONS.map(item => {
              const isSelected = sexo === item.value;
              return (
                <TouchableOpacity
                  key={item.value}
                  style={[styles.genderBtn, isSelected && styles.genderBtnActive]}
                  onPress={() => setSexo(item.value)}
                  activeOpacity={0.85}
                >
                  <Text style={[styles.genderText, isSelected && styles.genderTextActive]}>
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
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
              <Text style={styles.saveBtnText}>Confirmar mudanças</Text>
              <Ionicons name="checkmark" size={20} color={ritmaTheme.colors.textOnLime} />
            </>
          )}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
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
  backButton: {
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

  scrollContent: {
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

  // PHOTO SECTION
  photoSection: {
    alignItems: 'center',
    marginBottom: 24,
  },
  avatarWrapper: {
    position: 'relative',
  },
  avatar: {
    width: 108,
    height: 108,
    borderRadius: 32,
    borderWidth: 2,
    borderColor: ritmaTheme.colors.borderStrong,
  },
  avatarLoading: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: ritmaTheme.colors.surfaceTint,
  },
  avatarPlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: ritmaTheme.colors.surfaceTint,
  },
  cameraBtn: {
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
  photoTip: {
    color: ritmaTheme.colors.forest,
    fontSize: 13,
    fontWeight: '700',
    marginTop: 12,
  },

  // INPUTS
  inputGroup: {
    marginBottom: 12,
  },
  label: {
    color: ritmaTheme.colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 8,
    marginTop: 16,
    marginLeft: 2,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ritmaTheme.colors.surface,
    paddingHorizontal: 14,
    borderRadius: ritmaTheme.radius.md,
    borderWidth: 1,
    borderColor: ritmaTheme.colors.border,
    ...ritmaTheme.shadows.card,
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    color: ritmaTheme.colors.textPrimary,
    paddingVertical: 15,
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

  genderRow: {
    flexDirection: 'row',
    gap: 8,
  },
  genderBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: ritmaTheme.radius.md,
    borderWidth: 1,
    borderColor: ritmaTheme.colors.border,
    alignItems: 'center',
    backgroundColor: ritmaTheme.colors.surface,
  },
  genderBtnActive: {
    backgroundColor: ritmaTheme.colors.forest,
    borderColor: ritmaTheme.colors.forest,
  },
  genderText: {
    color: ritmaTheme.colors.textSecondary,
    fontWeight: '700',
    fontSize: 13,
  },
  genderTextActive: {
    color: ritmaTheme.colors.textOnForest,
  },

  saveBtn: {
    backgroundColor: ritmaTheme.colors.lime,
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: ritmaTheme.radius.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 28,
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