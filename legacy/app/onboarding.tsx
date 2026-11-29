import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Button from '../components/Button';
import { TEMPLATE_BUNDLES } from '../constants/templates';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { colors, borderRadius, spacing } from '../constants/theme';

interface OptionCardProps {
  title: string;
  description: string;
  selected: boolean;
  onPress: () => void;
}

function OptionCard({ title, description, selected, onPress, iconName, color }: OptionCardProps & { iconName?: string, color?: string }) {
  return (
    <TouchableOpacity
      style={[styles.optionCard, selected && { borderColor: color || colors.primary, backgroundColor: color ? color + '18' : colors.primarySoft }]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      {iconName && <View style={[styles.optionIcon, { backgroundColor: color + '25' }]}>
        <Ionicons name={iconName as any} size={24} color={color} />
      </View>}
      <View style={{ flex: 1 }}>
        <Text style={styles.optionTitle}>{title}</Text>
        <Text style={styles.optionDescription}>{description}</Text>
      </View>
    </TouchableOpacity>
  );
}

export default function Onboarding() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [motivation, setMotivation] = useState('');
  const [frequency, setFrequency] = useState('');
  const [commitment, setCommitment] = useState('');

  const [templateId, setTemplateId] = useState('');

  const handleNext = async () => {
    if (step === 1 && templateId) {
      await AsyncStorage.setItem('hasSeenOnboarding', 'true');
      await AsyncStorage.setItem('onboardingData', JSON.stringify({
        motivation,
        frequency,
        commitment,
        templateId
      }));
      router.replace('/auth');
      return;
    }

    if (step < 3) {
      setStep(step + 1);
    } else {
      await AsyncStorage.setItem('hasSeenOnboarding', 'true');
      await AsyncStorage.setItem('onboardingData', JSON.stringify({
        motivation,
        frequency,
        commitment
      }));
      router.replace('/auth');
    }
  };

  const canProceed = () => {
    if (step === 1) return templateId !== '' || motivation !== '';
    if (step === 2) return frequency !== '';
    if (step === 3) return commitment !== '';
    return false;
  };

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {step === 1 && (
          <>
            <Text style={styles.title}>O que você quer transformar hoje?</Text>
            <Text style={styles.subtitle}>
              Escolha um programa pronto e pule o trabalho de planejar. O App cria seus hábitos automaticamente.
            </Text>

            {TEMPLATE_BUNDLES.map(bundle => (
               <OptionCard
                 key={bundle.id}
                 title={bundle.title}
                 description={bundle.description}
                 iconName={bundle.iconName}
                 color={bundle.color}
                 selected={templateId === bundle.id}
                 onPress={() => {
                    setTemplateId(bundle.id);
                    setMotivation(bundle.category); 
                 }}
               />
            ))}
            
            <View style={{ marginVertical: 16, alignItems: 'center' }}>
               <Text style={{ color: colors.textTertiary }}>OU</Text>
            </View>

            <OptionCard
              title="Criar do Zero"
              description="Desejo planejar meu próprio caminho passo-a-passo"
              selected={templateId === 'custom'}
              onPress={() => setTemplateId('custom')}
            />
          </>
        )}

        {step === 2 && (
          <>
            <Text style={styles.title}>Com que frequência você quer praticar?</Text>
            <Text style={styles.subtitle}>
              Começar pequeno é a chave para criar hábitos duradouros.
            </Text>

            <OptionCard
              title="Todos os dias"
              description="Estou pronto para um compromisso diário"
              selected={frequency === 'diario'}
              onPress={() => setFrequency('diario')}
            />
            <OptionCard
              title="5 dias por semana"
              description="Quero consistência com flexibilidade"
              selected={frequency === 'seg-sex'}
              onPress={() => setFrequency('seg-sex')}
            />
            <OptionCard
              title="3-4 dias por semana"
              description="Prefiro começar devagar e aumentar gradualmente"
              selected={frequency === 'moderado'}
              onPress={() => setFrequency('moderado')}
            />
          </>
        )}

        {step === 3 && (
          <>
            <Text style={styles.title}>Qual é o seu nível de compromisso?</Text>
            <Text style={styles.subtitle}>
              Seja honesto consigo mesmo. Você sempre pode ajustar depois.
            </Text>

            <OptionCard
              title="Estou totalmente comprometido"
              description="Vou fazer isso acontecer, não importa o que aconteça"
              selected={commitment === 'alto'}
              onPress={() => setCommitment('alto')}
            />
            <OptionCard
              title="Vou dar o meu melhor"
              description="Estou motivado, mas sei que haverá desafios"
              selected={commitment === 'medio'}
              onPress={() => setCommitment('medio')}
            />
            <OptionCard
              title="Quero experimentar"
              description="Estou curioso e quero ver se funciona para mim"
              selected={commitment === 'baixo'}
              onPress={() => setCommitment('baixo')}
            />
          </>
        )}
      </ScrollView>

      <View style={styles.footer}>
        <View style={styles.progressDots}>
          {[1, 2, 3].map((dot) => (
            <View
              key={dot}
              style={[
                styles.dot,
                dot === step && styles.dotActive,
              ]}
            />
          ))}
        </View>

        <Button
          title={(step === 1 && templateId && templateId !== 'custom') || step === 3 ? 'Começar Desafio' : 'Continuar'}
          onPress={handleNext}
          disabled={!canProceed()}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: spacing.xxl,
    paddingTop: 60,
  },
  title: {
    fontFamily: 'Georgia',
    fontSize: 32,
    fontWeight: '400',
    color: colors.text,
    marginBottom: 12,
    lineHeight: 38,
  },
  subtitle: {
    fontSize: 17,
    color: colors.textSecondary,
    marginBottom: 32,
    lineHeight: 24,
  },
  optionCard: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: borderRadius.lg,
    padding: 20,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  optionIcon: {
    width: 48,
    height: 48,
    borderRadius: borderRadius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  optionCardSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  optionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 4,
  },
  optionDescription: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  footer: {
    padding: spacing.xxl,
    paddingBottom: 40,
    gap: 20,
  },
  progressDots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.surfaceMuted,
  },
  dotActive: {
    backgroundColor: colors.primary,
    width: 24,
  },
});
