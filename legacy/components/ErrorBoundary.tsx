import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Clipboard } from 'react-native';

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: React.ErrorInfo | null;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    this.setState({ errorInfo });
    console.error('[ErrorBoundary] Erro capturado:', error.message);
    console.error('[ErrorBoundary] Stack:', error.stack);
    console.error('[ErrorBoundary] Component stack:', errorInfo.componentStack);
  }

  handleCopy = () => {
    const { error, errorInfo } = this.state;
    const text = [
      `Erro: ${error?.message}`,
      `Stack: ${error?.stack}`,
      `Componente: ${errorInfo?.componentStack}`,
    ].join('\n\n');
    Clipboard.setString(text);
  };

  handleRetry = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
  };

  render() {
    if (this.state.hasError) {
      const { error, errorInfo } = this.state;
      return (
        <View style={styles.container}>
          <Text style={styles.title}>Algo deu errado</Text>
          <Text style={styles.subtitle}>{error?.message}</Text>
          <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
            <Text style={styles.label}>Stack trace:</Text>
            <Text style={styles.code}>{error?.stack}</Text>
            {errorInfo?.componentStack ? (
              <>
                <Text style={styles.label}>Árvore de componentes:</Text>
                <Text style={styles.code}>{errorInfo.componentStack}</Text>
              </>
            ) : null}
          </ScrollView>
          <View style={styles.actions}>
            <TouchableOpacity style={styles.button} onPress={this.handleCopy}>
              <Text style={styles.buttonText}>Copiar erro</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.button, styles.buttonPrimary]} onPress={this.handleRetry}>
              <Text style={[styles.buttonText, styles.buttonTextPrimary]}>Tentar novamente</Text>
            </TouchableOpacity>
          </View>
        </View>
      );
    }

    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
    padding: 24,
    paddingTop: 60,
  },
  title: {
    fontSize: 22,
    fontWeight: '600',
    color: '#CF6679',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    color: '#FFFFFF',
    marginBottom: 16,
    lineHeight: 22,
  },
  scroll: {
    flex: 1,
    backgroundColor: '#1E1E1E',
    borderRadius: 12,
    marginBottom: 16,
  },
  scrollContent: {
    padding: 16,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: '#BB86FC',
    marginBottom: 6,
    marginTop: 12,
  },
  code: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.7)',
    fontFamily: 'monospace',
    lineHeight: 18,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  button: {
    flex: 1,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
  },
  buttonPrimary: {
    backgroundColor: '#BB86FC',
    borderColor: '#BB86FC',
  },
  buttonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  buttonTextPrimary: {
    color: '#121212',
  },
});
