import React from 'react';
import { View, Text, ScrollView, StyleSheet, Dimensions } from 'react-native';
import { LineChart, BarChart, ContributionGraph } from 'react-native-chart-kit';
import { useAuth } from '../../contexts/AuthContext';
import { calculateStreak, calculateCompletionRate, shouldShowHabitToday } from '../../utils/habitUtils';
import { getMetasForToday, isMetaCompletedForToday } from '../../utils/metaUtils';
import { startOfWeek, endOfWeek, eachDayOfInterval, format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

const screenWidth = Dimensions.get('window').width;

export default function StatsScreen() {
  const { userProfile } = useAuth();
  const habits = userProfile?.habits || [];

  // Calcular estatísticas gerais
  const totalHabits = habits.length;
  const totalCompletions = habits.reduce((sum, h) => sum + h.completedDates.length, 0);
  const averageStreak = habits.length > 0
    ? Math.round(habits.reduce((sum, h) => sum + calculateStreak(h), 0) / habits.length)
    : 0;
  const averageCompletion = habits.length > 0
    ? Math.round(habits.reduce((sum, h) => sum + calculateCompletionRate(h), 0) / habits.length)
    : 0;

  // Dados para o gráfico de atividade semanal
  const today = new Date();
  
  const metas = userProfile?.metas || [];
  const numDays = 28;
  const recentDays = Array.from({ length: numDays }).map((_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (numDays - 1) + i);
    return d;
  });

  const contributionData = recentDays.map(date => {
    const dateStr = format(date, 'yyyy-MM-dd');
    let completed = 0;
    
    const hList = habits.filter(h => shouldShowHabitToday(h, date));
    hList.forEach(h => { if (h.completedDates.includes(dateStr)) completed++; });
    
    const mList = getMetasForToday(metas, date);
    mList.forEach(m => { if (isMetaCompletedForToday(m, date)) completed++; });
    
    return { date: dateStr, count: completed };
  });

  const weekStart = startOfWeek(today, { locale: ptBR });
  const weekEnd = endOfWeek(today, { locale: ptBR });
  const daysInWeek = eachDayOfInterval({ start: weekStart, end: weekEnd });

  const weeklyData = daysInWeek.map((day) => {
    const dateStr = format(day, 'yyyy-MM-dd');
    return habits.reduce((count, habit) => {
      return count + (habit.completedDates.includes(dateStr) ? 1 : 0);
    }, 0);
  });

  const weekLabels = daysInWeek.map((day) => format(day, 'EEE', { locale: ptBR }));

  // Dados para o gráfico de hábitos individuais
  const habitStats = habits.slice(0, 5).map((habit) => ({
    name: habit.name.length > 15 ? habit.name.substring(0, 15) + '...' : habit.name,
    completions: habit.completedDates.length,
  }));

  const chartConfig = {
    backgroundColor: '#1E1E1E',
    backgroundGradientFrom: '#1E1E1E',
    backgroundGradientTo: '#1E1E1E',
    decimalPlaces: 0,
    color: (opacity = 1) => `rgba(187, 134, 252, ${opacity})`,
    labelColor: (opacity = 1) => `rgba(255, 255, 255, ${opacity * 0.7})`,
    style: {
      borderRadius: 16,
    },
    propsForDots: {
      r: '6',
      strokeWidth: '2',
      stroke: '#BB86FC',
    },
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Estatísticas</Text>
        <Text style={styles.subtitle}>Acompanhe seu progresso</Text>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Cards de Resumo */}
        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{totalHabits}</Text>
            <Text style={styles.statLabel}>Hábitos</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{totalCompletions}</Text>
            <Text style={styles.statLabel}>Conclusões</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{averageStreak}</Text>
            <Text style={styles.statLabel}>Sequência Média</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{averageCompletion}%</Text>
            <Text style={styles.statLabel}>Taxa Média</Text>
          </View>
        </View>

        {/* Mapa de Calor 28 dias */}
        {(habits.length > 0 || metas.length > 0) && (
          <View style={styles.chartContainer}>
            <Text style={styles.chartTitle}>Atividade - Últimos 28 Dias</Text>
            <ContributionGraph
              values={contributionData}
              endDate={today}
              numDays={28}
              width={screenWidth - 48}
              height={220}
              chartConfig={chartConfig}
              tooltipDataAttrs={() => ({})}
              style={styles.chart}
            />
          </View>
        )}

        {/* Gráfico de Atividade Semanal */}
        {habits.length > 0 && (
          <View style={styles.chartContainer}>
            <Text style={styles.chartTitle}>Atividade desta Semana</Text>
            <LineChart
              data={{
                labels: weekLabels,
                datasets: [
                  {
                    data: weeklyData.length > 0 ? weeklyData : [0],
                  },
                ],
              }}
              width={screenWidth - 48}
              height={220}
              chartConfig={chartConfig}
              bezier
              style={styles.chart}
            />
          </View>
        )}

        {/* Gráfico de Hábitos Individuais */}
        {habitStats.length > 0 && (
          <View style={styles.chartContainer}>
            <Text style={styles.chartTitle}>Top 5 Hábitos</Text>
            <BarChart
              data={{
                labels: habitStats.map((h) => h.name),
                datasets: [
                  {
                    data: habitStats.map((h) => h.completions),
                  },
                ],
              }}
              width={screenWidth - 48}
              height={220}
              chartConfig={chartConfig}
              style={styles.chart}
              yAxisLabel=""
              yAxisSuffix=""
              fromZero
            />
          </View>
        )}

        {/* Lista de Hábitos com Detalhes */}
        {habits.length > 0 && (
          <View style={styles.habitsList}>
            <Text style={styles.habitsListTitle}>Detalhes dos Hábitos</Text>
            {habits.map((habit) => {
              const streak = calculateStreak(habit);
              const completionRate = calculateCompletionRate(habit);
              
              return (
                <View key={habit.id} style={styles.habitDetailCard}>
                  <View style={styles.habitDetailHeader}>
                    <Text style={styles.habitDetailName}>{habit.name}</Text>
                    <Text style={styles.habitDetailRate}>{completionRate}%</Text>
                  </View>
                  
                  <View style={styles.habitDetailStats}>
                    <View style={styles.habitDetailStat}>
                      <Text style={styles.habitDetailStatValue}>{streak}</Text>
                      <Text style={styles.habitDetailStatLabel}>dias de sequência</Text>
                    </View>
                    <View style={styles.habitDetailStat}>
                      <Text style={styles.habitDetailStatValue}>
                        {habit.completedDates.length}
                      </Text>
                      <Text style={styles.habitDetailStatLabel}>conclusões totais</Text>
                    </View>
                  </View>
                  
                  <View style={styles.progressBar}>
                    <View
                      style={[styles.progressBarFill, { width: `${completionRate}%` as `${number}%` }]}
                    />
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {habits.length === 0 && (
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>Nenhum dado disponível</Text>
            <Text style={styles.emptySubtext}>
              Adicione hábitos e comece a rastreá-los para ver suas estatísticas
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
  },
  header: {
    padding: 24,
    paddingTop: 60,
  },
  title: {
    fontSize: 32,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  subtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.7)',
    marginTop: 4,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: 24,
    paddingTop: 0,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 24,
  },
  statCard: {
    flex: 1,
    minWidth: '47%',
    backgroundColor: '#1E1E1E',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  statValue: {
    fontSize: 32,
    fontWeight: '700',
    color: '#BB86FC',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.7)',
    textAlign: 'center',
  },
  chartContainer: {
    marginBottom: 24,
  },
  chartTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 12,
  },
  chart: {
    borderRadius: 16,
  },
  habitsList: {
    marginBottom: 24,
  },
  habitsListTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 12,
  },
  habitDetailCard: {
    backgroundColor: '#1E1E1E',
    borderRadius: 16,
    padding: 20,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  habitDetailHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  habitDetailName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    flex: 1,
  },
  habitDetailRate: {
    fontSize: 20,
    fontWeight: '700',
    color: '#03DAC6',
  },
  habitDetailStats: {
    flexDirection: 'row',
    gap: 20,
    marginBottom: 12,
  },
  habitDetailStat: {
    flex: 1,
  },
  habitDetailStatValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#BB86FC',
  },
  habitDetailStatLabel: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.7)',
  },
  progressBar: {
    height: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#BB86FC',
    borderRadius: 4,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.7)',
  },
  emptySubtext: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.5)',
    marginTop: 8,
    textAlign: 'center',
    paddingHorizontal: 40,
  },
});
