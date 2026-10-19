import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
  useCallback,
} from 'react';
import { CartDto, DifferentOutletConflictDto } from '@localbite/shared-types';
import { AddCartItem } from '@localbite/shared-validation';
import { CustomerApiClient } from '../api/client';
import { useAuth } from '../auth/AuthContext';

function generateGuestToken(): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 10);
  return `guest_${timestamp}_${random}`;
}

export interface CartContextType {
  cart: CartDto | null;
  isLoading: boolean;
  error: string | null;
  guestToken: string;
  conflictData: DifferentOutletConflictDto | null;
  pendingItem: AddCartItem | null;
  totalQuantity: number;
  foodSubtotalPaise: number;
  formattedFoodSubtotal: string;
  refreshCart: () => Promise<void>;
  addItem: (
    dto: AddCartItem,
  ) => Promise<{ success: boolean; conflict?: DifferentOutletConflictDto; error?: string }>;
  updateQty: (cartItemId: string, newQty: number) => Promise<void>;
  removeItem: (cartItemId: string) => Promise<void>;
  confirmReplaceCart: () => Promise<void>;
  dismissConflict: () => void;
  clearCart: () => Promise<void>;
  validateCart: () => Promise<{ isValid: boolean; warnings: string[] }>;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export const CartProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { idToken, authState } = useAuth();
  const [cart, setCart] = useState<CartDto | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [guestToken] = useState<string>(() => generateGuestToken());
  const [conflictData, setConflictData] = useState<DifferentOutletConflictDto | null>(null);
  const [pendingItem, setPendingItem] = useState<AddCartItem | null>(null);

  const refreshCart = useCallback(async () => {
    try {
      setIsLoading(true);
      const data = await CustomerApiClient.getCart(idToken, guestToken);
      setCart(data);
      setError(null);
    } catch (err: unknown) {
      const msg = (err as Error).message || 'Failed to refresh cart';
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, [idToken, guestToken]);

  // Load cart on launch and whenever authState changes
  useEffect(() => {
    refreshCart();
  }, [refreshCart, authState]);

  // Merge cart when user transitions from GUEST to AUTHENTICATED
  useEffect(() => {
    if (authState === 'AUTHENTICATED' && idToken && guestToken) {
      CustomerApiClient.mergeCart(guestToken, idToken)
        .then((merged) => {
          if (merged) setCart(merged);
        })
        .catch(() => {
          // Non-blocking fallback
        });
    }
  }, [authState, idToken, guestToken]);

  const addItem = async (
    dto: AddCartItem,
  ): Promise<{ success: boolean; conflict?: DifferentOutletConflictDto; error?: string }> => {
    setIsLoading(true);
    setError(null);

    try {
      const updated = await CustomerApiClient.addItem(dto, idToken, guestToken);
      setCart(updated);
      setConflictData(null);
      setPendingItem(null);
      return { success: true };
    } catch (err: any) {
      if (err.code === 'DIFFERENT_OUTLET_CONFLICT' && err.details) {
        setConflictData(err.details);
        setPendingItem(dto);
        return { success: false, conflict: err.details };
      }

      const msg = err.message || 'Failed to add item to cart';
      setError(msg);
      return { success: false, error: msg };
    } finally {
      setIsLoading(false);
    }
  };

  const updateQty = async (cartItemId: string, newQty: number) => {
    setIsLoading(true);
    setError(null);

    try {
      const updated = await CustomerApiClient.updateItem(
        cartItemId,
        { quantity: newQty },
        idToken,
        guestToken,
      );
      setCart(updated);
    } catch (err: unknown) {
      setError((err as Error).message || 'Failed to update quantity');
    } finally {
      setIsLoading(false);
    }
  };

  const removeItem = async (cartItemId: string) => {
    setIsLoading(true);
    setError(null);

    try {
      const updated = await CustomerApiClient.removeItem(cartItemId, idToken, guestToken);
      setCart(updated);
    } catch (err: unknown) {
      setError((err as Error).message || 'Failed to remove item');
    } finally {
      setIsLoading(false);
    }
  };

  const confirmReplaceCart = async () => {
    if (!pendingItem) return;

    setIsLoading(true);
    setError(null);

    try {
      const updated = await CustomerApiClient.replaceOutletCart(pendingItem, idToken, guestToken);
      setCart(updated);
      setConflictData(null);
      setPendingItem(null);
    } catch (err: unknown) {
      setError((err as Error).message || 'Failed to replace cart');
    } finally {
      setIsLoading(false);
    }
  };

  const dismissConflict = () => {
    setConflictData(null);
    setPendingItem(null);
  };

  const clearCart = async () => {
    setIsLoading(true);
    try {
      await CustomerApiClient.clearCart(idToken, guestToken);
      setCart(null);
    } catch (err: unknown) {
      setError((err as Error).message || 'Failed to clear cart');
    } finally {
      setIsLoading(false);
    }
  };

  const validateCart = async (): Promise<{ isValid: boolean; warnings: string[] }> => {
    try {
      const res = await CustomerApiClient.validateCart(idToken, guestToken);
      if (res.cart) {
        setCart(res.cart);
      }
      return { isValid: res.isValid, warnings: res.warnings };
    } catch (err: unknown) {
      return { isValid: false, warnings: [(err as Error).message || 'Cart validation failed'] };
    }
  };

  const totalQuantity = cart?.totalQuantity ?? 0;
  const foodSubtotalPaise = cart?.foodSubtotalPaise ?? 0;
  const formattedFoodSubtotal = cart?.formattedFoodSubtotal ?? '₹0';

  return (
    <CartContext.Provider
      value={{
        cart,
        isLoading,
        error,
        guestToken,
        conflictData,
        pendingItem,
        totalQuantity,
        foodSubtotalPaise,
        formattedFoodSubtotal,
        refreshCart,
        addItem,
        updateQty,
        removeItem,
        confirmReplaceCart,
        dismissConflict,
        clearCart,
        validateCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = (): CartContextType => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};
