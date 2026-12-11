import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ImageBackground,
  Alert,
  ActivityIndicator,
  ScrollView,
  Image,
  Platform,
  StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import ViewShot from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import * as ImagePicker from 'expo-image-picker';
import { ritmaTheme } from '../theme/ritmaTheme';

const IMAGENS_PADRAO = [
  'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?q=80&w=1470&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?q=80&w=1470&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?q=80&w=1470&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5?q=80&w=1469&auto=format&fit=crop',
];

export default function ResumoTreinoScreen({ navigation, route }: any) {
  const dadosTreino = route.params?.treino || {};

  const treinoTitle = dadosTreino.titulo || 'Treino concluído';
  const tempoTreino = dadosTreino.tempo || '00:00';
  const volumeTotal = dadosTreino.volume || 'N/A';
  const musculos = dadosTreino.musculos || 'Corpo inteiro';

  const [fundo, setFundo] = useState(IMAGENS_PADRAO[0]);
  const [capturing, setCapturing] = useState(false);
  const viewShotRef = useRef<any>(null);

  const showMessage = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(`${title}\n\n${message}`);
    } else {
      Alert.alert(title, message);
    }
  };

  const pickImage = async () => {
    if (Platform.OS !== 'web') {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        showMessage('Permissão necessária', 'Precisamos acessar sua galeria para escolher a foto.');
        return;
      }
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [9, 16],
      quality: 0.8,
    });

    if (!result.canceled && result.assets?.[0]?.uri) {
      setFundo(result.assets[0].uri);
    }
  };

  const takePhoto = async () => {
    if (Platform.OS === 'web') {
      showMessage('Câmera no navegador', 'Use o botão de galeria para selecionar uma imagem no computador.');
      return;
    }

    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      showMessage('Permissão necessária', 'Precisamos acessar sua câmera para tirar a foto.');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: [9, 16],
      quality: 0.8,
    });

    if (!result.canceled && result.assets?.[0]?.uri) {
      setFundo(result.assets[0].uri);
    }
  };

  const shareTreino = async () => {
    if (Platform.OS === 'web') {
      showMessage(
        'Disponível no celular',
        'A exportação direta da imagem para o Story funciona no aplicativo mobile.'
      );
      return;
    }

    try {
      setCapturing(true);
      const uri = await viewShotRef.current.capture();
      const canShare = await Sharing.isAvailableAsync();

      if (canShare) {
        await Sharing.shareAsync(uri, {
          mimeType: 'image/jpeg',
          dialogTitle: 'Compartilhar treino ritma.',
        });
      }
    } catch (error) {
      showMessage('Erro', 'Não foi possível gerar a imagem para compartilhamento.');
    } finally {
      setCapturing(false);
    }
  };

  const fecharResumo = () => {
    navigation.navigate('MainTabs', { screen: 'Hoje' });
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <StatusBar barStyle="dark-content" backgroundColor={ritmaTheme.colors.background} />

      {/* TOP BAR */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.closeButton}
          onPress={fecharResumo}
          activeOpacity={0.8}
        >
          <Ionicons name="close" size={20} color={ritmaTheme.colors.textPrimary} />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Resumo do treino</Text>

        <TouchableOpacity onPress={fecharResumo} activeOpacity={0.8}>
          <Text style={styles.skipText}>Concluir</Text>
        </TouchableOpacity>
      </View>

      {/* CARD COMPARTILHÁVEL */}
      <View style={styles.shotContainer}>
        <ViewShot ref={viewShotRef} options={{ format: 'jpg', quality: 0.9 }} style={styles.flex}>
          <ImageBackground
            source={{ uri: fundo }}
            style={styles.cardImage}
            imageStyle={styles.cardImageRadius}
          >
            <View style={styles.overlay}>
              <View style={styles.cardTopBadge}>
                <Text style={styles.cardTopBadgeText}>TREINO CONCLUÍDO</Text>
              </View>

              <View style={styles.statsContainer}>
                <Text style={styles.valueTitle} numberOfLines={2}>
                  {treinoTitle}
                </Text>
                <Text style={styles.valueSmall}>{musculos}</Text>

                <View style={styles.rowStats}>
                  <View style={styles.statItem}>
                    <Text style={styles.label}>TEMPO</Text>
                    <Text style={styles.value}>{tempoTreino}</Text>
                  </View>
                  <View style={styles.statDivider} />
                  <View style={styles.statItem}>
                    <Text style={styles.label}>VOLUME</Text>
                    <Text style={styles.value}>{volumeTotal}</Text>
                  </View>
                </View>
              </View>

              <View style={styles.brandContainer}>
                <View style={styles.brandMark}>
                  <Ionicons name="flash" size={14} color={ritmaTheme.colors.textOnLime} />
                </View>
                <Text style={styles.brandText}>ritma.</Text>
              </View>
            </View>
          </ImageBackground>
        </ViewShot>
      </View>

      {/* SELETOR DE FUNDO */}
      <View style={styles.imageSelectorContainer}>
        <Text style={styles.selectorTitle}>ESCOLHA O FUNDO</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.scrollImages}
        >
          <TouchableOpacity style={styles.iconButton} onPress={takePhoto} activeOpacity={0.8}>
            <Ionicons name="camera-outline" size={24} color={ritmaTheme.colors.textPrimary} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.iconButton} onPress={pickImage} activeOpacity={0.8}>
            <Ionicons name="images-outline" size={24} color={ritmaTheme.colors.textPrimary} />
          </TouchableOpacity>

          {IMAGENS_PADRAO.map((img, index) => (
            <TouchableOpacity key={index} onPress={() => setFundo(img)} activeOpacity={0.85}>
              <Image
                source={{ uri: img }}
                style={[styles.miniImage, fundo === img && styles.miniImageActive]}
              />
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* BOTÃO DE COMPARTILHAR VERDE-LIMA */}
      <TouchableOpacity
        style={styles.btnPrimary}
        onPress={shareTreino}
        disabled={capturing}
        activeOpacity={0.9}
      >
        {capturing ? (
          <ActivityIndicator color={ritmaTheme.colors.textOnLime} />
        ) : (
          <>
            <Ionicons name="share-social-outline" size={20} color={ritmaTheme.colors.textOnLime} />
            <Text style={styles.btnPrimaryText}>Compartilhar resultado</Text>
          </>
        )}
      </TouchableOpacity>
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
    paddingHorizontal: ritmaTheme.spacing.lg,
    paddingBottom: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    marginBottom: 8,
  },
  closeButton: {
    width: 38,
    height: 38,
    borderRadius: ritmaTheme.radius.pill,
    backgroundColor: ritmaTheme.colors.surface,
    borderWidth: 1,
    borderColor: ritmaTheme.colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    color: ritmaTheme.colors.textPrimary,
    fontSize: 16,
    fontWeight: '800',
  },
  skipText: {
    color: ritmaTheme.colors.forest,
    fontSize: 14,
    fontWeight: '800',
  },

  shotContainer: {
    flex: 1,
    borderRadius: ritmaTheme.radius.xl,
    overflow: 'hidden',
    marginBottom: 18,
    ...ritmaTheme.shadows.forestHero,
  },
  cardImage: {
    flex: 1,
    justifyContent: 'center',
  },
  cardImageRadius: {
    borderRadius: ritmaTheme.radius.xl,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(20, 41, 29, 0.72)',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 28,
    paddingHorizontal: 22,
  },
  cardTopBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: ritmaTheme.radius.pill,
  },
  cardTopBadgeText: {
    color: ritmaTheme.colors.lime,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },

  statsContainer: {
    width: '100%',
    alignItems: 'center',
  },
  valueTitle: {
    color: ritmaTheme.colors.textOnForest,
    fontSize: 28,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: -0.5,
  },
  valueSmall: {
    color: ritmaTheme.colors.lime,
    fontSize: 13,
    fontWeight: '700',
    marginTop: 6,
    marginBottom: 26,
  },
  rowStats: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: ritmaTheme.radius.lg,
    paddingVertical: 14,
    paddingHorizontal: 24,
    gap: 24,
  },
  statItem: {
    alignItems: 'center',
  },
  statDivider: {
    width: 1,
    height: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  label: {
    color: ritmaTheme.colors.textOnForestMuted,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  value: {
    color: ritmaTheme.colors.textOnForest,
    fontSize: 22,
    fontWeight: '800',
  },

  brandContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandMark: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: ritmaTheme.colors.lime,
    justifyContent: 'center',
    alignItems: 'center',
  },
  brandText: {
    color: ritmaTheme.colors.textOnForest,
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: -0.5,
  },

  imageSelectorContainer: {
    marginBottom: 16,
  },
  selectorTitle: {
    color: ritmaTheme.colors.textMuted,
    fontSize: 10,
    fontWeight: '800',
    marginBottom: 10,
    letterSpacing: 0.8,
  },
  scrollImages: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  iconButton: {
    width: 56,
    height: 56,
    backgroundColor: ritmaTheme.colors.surface,
    borderRadius: ritmaTheme.radius.md,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: ritmaTheme.colors.border,
  },
  miniImage: {
    width: 56,
    height: 56,
    borderRadius: ritmaTheme.radius.md,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  miniImageActive: {
    borderColor: ritmaTheme.colors.forest,
  },

  btnPrimary: {
    flexDirection: 'row',
    backgroundColor: ritmaTheme.colors.lime,
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: ritmaTheme.radius.md,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  btnPrimaryText: {
    color: ritmaTheme.colors.textOnLime,
    fontWeight: '800',
    fontSize: 15,
  },
});