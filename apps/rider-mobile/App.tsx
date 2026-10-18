import React, { useState, useEffect } from 'react';
import { SafeAreaView, StyleSheet, ActivityIndicator, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { colors } from '@localbite/design-tokens';
import { RiderActiveTaskDto } from '@localbite/shared-types';
import { RiderAuthProvider, useRiderAuth } from './src/auth/RiderAuthContext';
import { RiderApiClient } from './src/api/RiderApiClient';
import { RiderWelcomeScreen } from './src/screens/RiderWelcomeScreen';
import { RiderLoginScreen } from './src/screens/RiderLoginScreen';
import { RiderOtpScreen } from './src/screens/RiderOtpScreen';
import { RiderProfileSetupScreen } from './src/screens/RiderProfileSetupScreen';
import { RiderStatusScreen } from './src/screens/RiderStatusScreen';
import { RiderHomeScreen } from './src/screens/RiderHomeScreen';
import { RiderAccountScreen } from './src/screens/RiderAccountScreen';
import { RiderEarningsScreen } from './src/screens/RiderEarningsScreen';
import { RiderHistoryScreen } from './src/screens/RiderHistoryScreen';
import { ActiveDeliveryScreen } from './src/screens/ActiveDeliveryScreen';
import { DeliveryCompletedModal } from './src/screens/DeliveryCompletedModal';

type UnauthScreen = 'WELCOME' | 'LOGIN' | 'OTP';
type AppScreen = 'HOME' | 'ACCOUNT' | 'EARNINGS' | 'HISTORY' | 'ACTIVE_DELIVERY';

function RiderNavigator() {
  const { authState, idToken } = useRiderAuth();
  const [unauthScreen, setUnauthScreen] = useState<UnauthScreen>('WELCOME');
  const [activeScreen, setActiveScreen] = useState<AppScreen>('HOME');
  const [currentTask, setCurrentTask] = useState<RiderActiveTaskDto | null>(null);
  const [completedTask, setCompletedTask] = useState<RiderActiveTaskDto | null>(null);
  const [showCompletedModal, setShowCompletedModal] = useState<boolean>(false);

  // Check for active task on mount or when returning to home
  useEffect(() => {
    if (authState === 'APPROVED' && idToken) {
      RiderApiClient.getActiveTask(idToken)
        .then((task) => {
          if (task) {
            setCurrentTask(task);
          }
        })
        .catch(() => {});
    }
  }, [authState, idToken]);

  if (authState === 'INITIALIZING') {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  // 1. Unauthenticated onboarding flow
  if (authState === 'UNAUTHENTICATED') {
    switch (unauthScreen) {
      case 'LOGIN':
        return (
          <RiderLoginScreen
            onSuccess={() => setUnauthScreen('OTP')}
            onBack={() => setUnauthScreen('WELCOME')}
          />
        );
      case 'OTP':
        return (
          <RiderOtpScreen onSuccess={() => {}} onEditNumber={() => setUnauthScreen('LOGIN')} />
        );
      case 'WELCOME':
      default:
        return <RiderWelcomeScreen onLoginPress={() => setUnauthScreen('LOGIN')} />;
    }
  }

  // 2. Profile Setup
  if (authState === 'PENDING_PROFILE') {
    return <RiderProfileSetupScreen onSuccess={() => {}} />;
  }

  // 3. Status Gate (Pending review, Suspended, or Rejected)
  if (authState === 'PENDING_APPROVAL' || authState === 'SUSPENDED' || authState === 'REJECTED') {
    return <RiderStatusScreen />;
  }

  // 4. Approved Rider Protected App Screens
  const refreshActiveTask = async () => {
    try {
      const task = await RiderApiClient.getActiveTask(idToken);
      setCurrentTask(task);
      if (!task) {
        setActiveScreen('HOME');
      }
    } catch {
      // Ignore refresh error
    }
  };

  const handleDeliveryCompleted = (completed: RiderActiveTaskDto) => {
    setCompletedTask(completed);
    setShowCompletedModal(true);
    setCurrentTask(null);
    setActiveScreen('HOME');
  };

  let screenComponent;
  switch (activeScreen) {
    case 'ACCOUNT':
      screenComponent = <RiderAccountScreen onBack={() => setActiveScreen('HOME')} />;
      break;
    case 'EARNINGS':
      screenComponent = <RiderEarningsScreen onBack={() => setActiveScreen('HOME')} />;
      break;
    case 'HISTORY':
      screenComponent = <RiderHistoryScreen onBack={() => setActiveScreen('HOME')} />;
      break;
    case 'ACTIVE_DELIVERY':
      if (currentTask) {
        screenComponent = (
          <ActiveDeliveryScreen
            task={currentTask}
            onRefreshTask={refreshActiveTask}
            onCompleted={handleDeliveryCompleted}
          />
        );
      } else {
        screenComponent = (
          <RiderHomeScreen
            onAccountPress={() => setActiveScreen('ACCOUNT')}
            onEarningsPress={() => setActiveScreen('EARNINGS')}
            onHistoryPress={() => setActiveScreen('HISTORY')}
            onActiveDeliveryPress={(task) => {
              setCurrentTask(task);
              setActiveScreen('ACTIVE_DELIVERY');
            }}
          />
        );
      }
      break;
    case 'HOME':
    default:
      screenComponent = (
        <RiderHomeScreen
          onAccountPress={() => setActiveScreen('ACCOUNT')}
          onEarningsPress={() => setActiveScreen('EARNINGS')}
          onHistoryPress={() => setActiveScreen('HISTORY')}
          onActiveDeliveryPress={(task) => {
            setCurrentTask(task);
            setActiveScreen('ACTIVE_DELIVERY');
          }}
        />
      );
      break;
  }

  return (
    <>
      {screenComponent}
      <DeliveryCompletedModal
        visible={showCompletedModal}
        task={completedTask}
        onDone={() => {
          setShowCompletedModal(false);
          setCompletedTask(null);
        }}
      />
    </>
  );
}

export default function App() {
  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
      <RiderAuthProvider>
        <RiderNavigator />
      </RiderAuthProvider>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
  },
});
