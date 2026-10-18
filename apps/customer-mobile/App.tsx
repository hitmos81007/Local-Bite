import React, { useState } from 'react';
import { SafeAreaView, StyleSheet, ActivityIndicator, View, Alert } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { colors } from '@localbite/design-tokens';
import {
  AddressDto,
  InitiateCheckoutResponseDto,
  PaymentVerificationResponseDto,
} from '@localbite/shared-types';
import { AuthProvider, useAuth } from './src/auth/AuthContext';
import { LocationProvider } from './src/context/LocationContext';
import { CartProvider, useCart } from './src/context/CartContext';

// Auth Screens
import { WelcomeScreen } from './src/screens/WelcomeScreen';
import { PhoneEntryScreen } from './src/screens/PhoneEntryScreen';
import { OtpVerificationScreen } from './src/screens/OtpVerificationScreen';
import { ProfileSetupScreen } from './src/screens/ProfileSetupScreen';
import { SuspendedScreen } from './src/screens/SuspendedScreen';
import { AccountScreen } from './src/screens/AccountScreen';

// Discovery, Menu & Cart Screens (Phase 05)
import { CustomerHomeScreen } from './src/screens/CustomerHomeScreen';
import { LocationSelectionScreen } from './src/screens/LocationSelectionScreen';
import { SearchScreen } from './src/screens/SearchScreen';
import { VendorMenuScreen } from './src/screens/VendorMenuScreen';
import { ShoppingCartScreen } from './src/screens/ShoppingCartScreen';
import { CheckoutHandoffScreen } from './src/screens/CheckoutHandoffScreen';

// Checkout & Order Screens (Phase 06)
import { DeliveryAddressScreen } from './src/screens/DeliveryAddressScreen';
import { CheckoutScreen } from './src/screens/CheckoutScreen';
import { PaymentProcessingScreen } from './src/screens/PaymentProcessingScreen';
import { OrderConfirmationScreen } from './src/screens/OrderConfirmationScreen';
import { OrdersScreen } from './src/screens/OrdersScreen';
import { OrderDetailsScreen } from './src/screens/OrderDetailsScreen';

// Reusable Components
import { BottomTabBar, TabKey } from './src/components/BottomTabBar';
import { CartStickyBar } from './src/components/CartStickyBar';
import { ConfirmReplaceCartModal } from './src/components/ConfirmReplaceCartModal';

type Screen =
  | 'HOME'
  | 'SEARCH'
  | 'ORDERS'
  | 'ACCOUNT'
  | 'LOCATION_SELECT'
  | 'VENDOR_MENU'
  | 'CART'
  | 'CHECKOUT_HANDOFF'
  | 'DELIVERY_ADDRESS'
  | 'CHECKOUT'
  | 'PAYMENT_PROCESSING'
  | 'ORDER_CONFIRMATION'
  | 'ORDER_DETAILS'
  | 'WELCOME'
  | 'PHONE'
  | 'OTP'
  | 'PROFILE_SETUP';

function MainNavigator() {
  const { authState } = useAuth();
  const { totalQuantity } = useCart();
  const [currentScreen, setCurrentScreen] = useState<Screen>('HOME');
  const [selectedOutletId, setSelectedOutletId] = useState<string | null>(null);

  // Phase 06 Checkout & Order state variables
  const [selectedAddress, setSelectedAddress] = useState<AddressDto | null>(null);
  const [paymentInitiation, setPaymentInitiation] = useState<InitiateCheckoutResponseDto | null>(
    null,
  );
  const [orderConfirmation, setOrderConfirmation] =
    useState<PaymentVerificationResponseDto | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  if (authState === 'INITIALIZING') {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (authState === 'SUSPENDED') {
    return <SuspendedScreen />;
  }

  if (authState === 'PENDING_PROFILE') {
    return <ProfileSetupScreen onSuccess={() => setCurrentScreen('HOME')} />;
  }

  // Handle Tab Bar selection
  const handleTabPress = (tab: TabKey) => {
    setCurrentScreen(tab);
  };

  const isMainTabScreen =
    currentScreen === 'HOME' ||
    currentScreen === 'SEARCH' ||
    currentScreen === 'ORDERS' ||
    currentScreen === 'ACCOUNT';

  const renderActiveScreen = () => {
    switch (currentScreen) {
      case 'WELCOME':
        return <WelcomeScreen onSignInPress={() => setCurrentScreen('PHONE')} />;

      case 'PHONE':
        return (
          <PhoneEntryScreen
            onSuccess={() => setCurrentScreen('OTP')}
            onBack={() => setCurrentScreen('HOME')}
          />
        );

      case 'OTP':
        return (
          <OtpVerificationScreen
            onSuccess={() => {
              // Return to previous flow if cart had items, else go to HOME
              if (totalQuantity > 0) {
                setCurrentScreen('DELIVERY_ADDRESS');
              } else {
                setCurrentScreen('HOME');
              }
            }}
            onEditNumber={() => setCurrentScreen('PHONE')}
          />
        );

      case 'LOCATION_SELECT':
        return <LocationSelectionScreen onBack={() => setCurrentScreen('HOME')} />;

      case 'SEARCH':
        return (
          <SearchScreen
            onBack={() => setCurrentScreen('HOME')}
            onOutletPress={(outletId) => {
              setSelectedOutletId(outletId);
              setCurrentScreen('VENDOR_MENU');
            }}
          />
        );

      case 'VENDOR_MENU':
        if (!selectedOutletId) {
          return (
            <CustomerHomeScreen
              onAccountPress={() => setCurrentScreen('ACCOUNT')}
              onLoginPress={() => setCurrentScreen('WELCOME')}
              onChangeLocationPress={() => setCurrentScreen('LOCATION_SELECT')}
              onOutletPress={(id) => {
                setSelectedOutletId(id);
                setCurrentScreen('VENDOR_MENU');
              }}
              onSearchPress={() => setCurrentScreen('SEARCH')}
            />
          );
        }
        return (
          <VendorMenuScreen
            outletId={selectedOutletId}
            onBack={() => setCurrentScreen('HOME')}
            onViewCart={() => setCurrentScreen('CART')}
          />
        );

      case 'CART':
        return (
          <ShoppingCartScreen
            onBack={() => setCurrentScreen(selectedOutletId ? 'VENDOR_MENU' : 'HOME')}
            onExplore={() => setCurrentScreen('HOME')}
            onProceedToCheckout={() => {
              if (authState === 'GUEST') {
                // Guests must authenticate before placing order (Section 5)
                setCurrentScreen('WELCOME');
              } else {
                setCurrentScreen('DELIVERY_ADDRESS');
              }
            }}
          />
        );

      case 'CHECKOUT_HANDOFF':
        return (
          <CheckoutHandoffScreen
            onBackToCart={() => setCurrentScreen('CART')}
            onBackToHome={() => setCurrentScreen('HOME')}
            onLoginPress={() => setCurrentScreen('WELCOME')}
          />
        );

      case 'DELIVERY_ADDRESS':
        return (
          <DeliveryAddressScreen
            onBack={() => setCurrentScreen('CART')}
            onAddressSelected={(address) => {
              setSelectedAddress(address);
              setCurrentScreen('CHECKOUT');
            }}
          />
        );

      case 'CHECKOUT':
        if (!selectedAddress) {
          return (
            <DeliveryAddressScreen
              onBack={() => setCurrentScreen('CART')}
              onAddressSelected={(address) => {
                setSelectedAddress(address);
                setCurrentScreen('CHECKOUT');
              }}
            />
          );
        }
        return (
          <CheckoutScreen
            selectedAddress={selectedAddress}
            onChangeAddress={() => setCurrentScreen('DELIVERY_ADDRESS')}
            onEditCart={() => setCurrentScreen('CART')}
            onProceedToPayment={(initiationData) => {
              setPaymentInitiation(initiationData);
              setCurrentScreen('PAYMENT_PROCESSING');
            }}
          />
        );

      case 'PAYMENT_PROCESSING':
        if (!paymentInitiation) {
          setCurrentScreen('CART');
          return null;
        }
        return (
          <PaymentProcessingScreen
            initiationData={paymentInitiation}
            onPaymentSuccess={(result) => {
              setOrderConfirmation(result);
              setCurrentScreen('ORDER_CONFIRMATION');
            }}
            onPaymentFailed={(err) => {
              Alert.alert('Payment Error', err);
            }}
            onCancel={() => setCurrentScreen('CHECKOUT')}
          />
        );

      case 'ORDER_CONFIRMATION':
        if (!orderConfirmation) {
          setCurrentScreen('ORDERS');
          return null;
        }
        return (
          <OrderConfirmationScreen
            confirmationData={orderConfirmation}
            onViewOrderDetails={(orderId) => {
              setSelectedOrderId(orderId);
              setCurrentScreen('ORDER_DETAILS');
            }}
            onBackToHome={() => setCurrentScreen('HOME')}
          />
        );

      case 'ORDERS':
        return (
          <OrdersScreen
            onExplore={() => setCurrentScreen('HOME')}
            onLoginPress={() => setCurrentScreen('WELCOME')}
            onSelectOrder={(orderId) => {
              setSelectedOrderId(orderId);
              setCurrentScreen('ORDER_DETAILS');
            }}
          />
        );

      case 'ORDER_DETAILS':
        if (!selectedOrderId) {
          return (
            <OrdersScreen
              onExplore={() => setCurrentScreen('HOME')}
              onLoginPress={() => setCurrentScreen('WELCOME')}
              onSelectOrder={(orderId) => {
                setSelectedOrderId(orderId);
                setCurrentScreen('ORDER_DETAILS');
              }}
            />
          );
        }
        return (
          <OrderDetailsScreen
            orderId={selectedOrderId}
            onBack={() => setCurrentScreen('ORDERS')}
          />
        );

      case 'ACCOUNT':
        return <AccountScreen onBackToHome={() => setCurrentScreen('HOME')} />;

      case 'HOME':
      default:
        return (
          <CustomerHomeScreen
            onAccountPress={() => setCurrentScreen('ACCOUNT')}
            onLoginPress={() => setCurrentScreen('WELCOME')}
            onChangeLocationPress={() => setCurrentScreen('LOCATION_SELECT')}
            onOutletPress={(outletId) => {
              setSelectedOutletId(outletId);
              setCurrentScreen('VENDOR_MENU');
            }}
            onSearchPress={() => setCurrentScreen('SEARCH')}
          />
        );
    }
  };

  return (
    <View style={styles.navigatorContainer}>
      <View style={styles.screenWrapper}>{renderActiveScreen()}</View>

      {/* Persistent Cart Bar on main tabs if cart has items */}
      {(currentScreen === 'HOME' || currentScreen === 'SEARCH') && totalQuantity > 0 && (
        <CartStickyBar onPress={() => setCurrentScreen('CART')} />
      )}

      {/* Bottom Tab Bar for primary tabs */}
      {isMainTabScreen && (
        <BottomTabBar
          activeTab={
            currentScreen === 'SEARCH' ||
            currentScreen === 'ORDERS' ||
            currentScreen === 'ACCOUNT'
              ? currentScreen
              : 'HOME'
          }
          onTabPress={handleTabPress}
        />
      )}

      {/* Global Conflict Modal for Single-Outlet Cart rule */}
      <ConfirmReplaceCartModal />
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
      <AuthProvider>
        <LocationProvider>
          <CartProvider>
            <MainNavigator />
          </CartProvider>
        </LocationProvider>
      </AuthProvider>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  navigatorContainer: {
    flex: 1,
  },
  screenWrapper: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
  },
});
