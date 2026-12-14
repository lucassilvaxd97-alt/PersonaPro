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
  Share,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path, Circle } from 'react-native-svg';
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

function RitmaMiniMark() {
  return (
    <Svg width={24} height={24} viewBox="0 0 116 116" fill="none">
      <Circle cx={58} cy={58} r={52} fill={ritmaTheme.colors.forest} />
      <Path
        d="M39 76L51.5 44C53.6 38.6 58.6 35 64.4 35H75"
        stroke={ritmaTheme.colors.lime}
        strokeWidth={11}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M46 63C54.5 63 59.5 57.2 63 48.5"
        stroke={ritmaTheme.colors.lime}
        strokeWidth={9.5}
        strokeLinecap="round"
      />
      <Circle cx={75} cy={68} r={5.5} fill={ritmaTheme.colors.background} />
    </Svg>
  );
}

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
      quality: 0.85,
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
      quality: 0.85,
    });

    if (!result.canceled && result.assets?.[0]?.uri) {
      setFundo(result.assets[0].uri);
    }
  };

  const shareTreino = async () => {
    const resumoTexto =
      `🏋️ Treino concluído no ritma.!\n` +
      `${treinoTitle} (${musculos})\n` +
      `⏱️ Tempo: ${tempoTreino} • 💪 Volume: ${volumeTotal} • ⚡ +100 XP`;

    if (Platform.OS === 'web') {
      try {
        if (typeof navigator !== 'undefined' && navigator.share) {
          await navigator.share({
            title: 'Resumo do treino ritma.',
            text: resumoTexto,
          });
        } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
          await navigator.clipboard.writeText(resumoTexto);
          showMessage(
            'Resumo copiado!',
            'Os dados do seu treino foram copiados. Cole no WhatsApp ou Instagram para compartilhar.'
          );
        }
      } catch (err) {
        console.log('Compartilhamento web cancelado:', err);
      }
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
      } else {
        await Share.share({ message: resumoTexto });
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

        <Text style={styles.headerTitle}>Compartilhar treino</Text>

        <TouchableOpacity onPress={fecharResumo} activeOpacity={0.8}>
          <Text style={styles.skipText}>Concluir</Text>
        </TouchableOpacity>
      </View>

      {/* CARD COMPARTILHÁVEL (FOTO EM DESTAQUE + OVERLAY EDITORIAL NA BASE) */}
      <View style={styles.shotContainer}>
        <ViewShot ref={viewShotRef} options={{ format: 'jpg', quality: 0.92 }} style={styles.flex}>
          <ImageBackground
            source={{ uri: fundo }}
            style={styles.cardImage}
            imageStyle={styles.cardImageRadius}
            resizeMode="cover"
          >
            <LinearGradient
              colors={[
                'rgba(13, 28, 20, 0.58)',
                'rgba(13, 28, 20, 0.04)',
                'rgba(13, 28, 20, 0.22)',
                'rgba(13, 28, 20, 0.94)',
              ]}
              locations={[0, 0.28, 0.56, 1]}
              style={styles.gradientOverlay}
            >
              {/* TOPO DO CARD: MARCA RITMA. + SELO LIMA */}
              <View style={styles.cardHeaderRow}>
                <View style={styles.brandPill}>
                  <RitmaMiniMark />
                  <Text style={styles.brandText}>ritma.</Text>
                </View>

                <View style={styles.xpPill}>
                  <Ionicons name="flash" size={12} color={ritmaTheme.colors.textOnLime} />
                  <Text style={styles.xpPillText}>+100 XP</Text>
                </View>
              </View>

              {/* BASE DO CARD: TÍTULO + MÉTRICAS EM GRADE LIMPA */}
              <View style={styles.bottomMetricsBlock}>
                <Text style={styles.kickerText}>TREINO CONCLUÍDO</Text>
                <Text style={styles.valueTitle} numberOfLines={2}>
                  {treinoTitle}
                </Text>
                <Text style={styles.valueSmall}>{musculos}</Text>

                <View style={styles.metricsGlassBar}>
                  <View style={styles.statItem}>
                    <Text style={styles.label}>DURAÇÃO</Text>
                    <Text style={styles.value}>{tempoTreino}</Text>
                  </View>

                  <View style={styles.statDivider} />

                  <View style={styles.statItem}>
                    <Text style={styles.label}>VOLUME TOTAL</Text>
                    <Text style={styles.value}>{volumeTotal}</Text>
                  </View>
                </View>
              </View>
            </LinearGradient>
          </ImageBackground>
        </ViewShot>
      </View>

      {/* SELETOR DE FUNDO (CÂMERA, GALERIA E FOTOS PADRÃO) */}
      <View style={styles.imageSelectorContainer}>
        <Text style={styles.selectorTitle}>FOTO DE FUNDO</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.scrollImages}
        >
          <TouchableOpacity style={styles.iconButton} onPress={takePhoto} activeOpacity={0.8}>
            <Ionicons name="camera-outline" size={22} color={ritmaTheme.colors.forest} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.iconButton} onPress={pickImage} activeOpacity={0.8}>
            <Ionicons name="images-outline" size={22} color={ritmaTheme.colors.forest} />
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
    paddingVertical: 10,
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

  // CARD DO STORY
  shotContainer: {
    flex: 1,
    borderRadius: ritmaTheme.radius.xl,
    overflow: 'hidden',
    marginBottom: 16,
    ...ritmaTheme.shadows.forestHero,
  },
  cardImage: {
    flex: 1,
  },
  cardImageRadius: {
    borderRadius: ritmaTheme.radius.xl,
  },
  gradientOverlay: {
    flex: 1,
    justifyContent: 'space-between',
    padding: 20,
  },

  // TOPO DO STORY
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  brandPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: 'rgba(13, 28, 20, 0.55)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: ritmaTheme.radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  brandText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  xpPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: ritmaTheme.colors.lime,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: ritmaTheme.radius.pill,
  },
  xpPillText: {
    color: ritmaTheme.colors.textOnLime,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.4,
  },

  // BASE DO STORY (DADOS DO TREINO)
  bottomMetricsBlock: {
    width: '100%',
  },
  kickerText: {
    color: ritmaTheme.colors.lime,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
    marginBottom: 4,
  },
  valueTitle: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '900',
    letterSpacing: -0.6,
    lineHeight: 30,
  },
  valueSmall: {
    color: 'rgba(247, 248, 245, 0.78)',
    fontSize: 13,
    fontWeight: '600',
    marginTop: 4,
    marginBottom: 14,
  },
  metricsGlassBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(20, 41, 29, 0.78)',
    borderRadius: ritmaTheme.radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    width: 1,
    height: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
  },
  label: {
    color: 'rgba(247, 248, 245, 0.65)',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.9,
    marginBottom: 3,
  },
  value: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: -0.4,
  },

  // SELETOR DE FOTO
  imageSelectorContainer: {
    marginBottom: 14,
  },
  selectorTitle: {
    color: ritmaTheme.colors.textMuted,
    fontSize: 10,
    fontWeight: '800',
    marginBottom: 8,
    letterSpacing: 0.8,
  },
  scrollImages: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  iconButton: {
    width: 52,
    height: 52,
    backgroundColor: ritmaTheme.colors.surfaceTint,
    borderRadius: ritmaTheme.radius.md,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: ritmaTheme.colors.borderStrong,
  },
  miniImage: {
    width: 52,
    height: 52,
    borderRadius: ritmaTheme.radius.md,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  miniImageActive: {
    borderColor: ritmaTheme.colors.lime,
  },

  // CTA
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