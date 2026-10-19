import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { PilotAreaDto, ServiceabilityResponseDto } from '@localbite/shared-types';
import { CustomerApiClient } from '../api/client';

export interface DeliveryLocation {
  name: string;
  locality: string;
  city: string;
  latitude: number;
  longitude: number;
  isServiceable: boolean;
  serviceZoneName?: string;
  maxDeliveryMinutes?: number;
}

export const DEFAULT_DELIVERY_LOCATION: DeliveryLocation = {
  name: 'Koramangala 5th Block',
  locality: 'Koramangala',
  city: 'Bengaluru',
  latitude: 12.9352,
  longitude: 77.6245,
  isServiceable: true,
  serviceZoneName: 'Koramangala Prime Zone, Bengaluru',
  maxDeliveryMinutes: 25,
};

export interface LocationContextType {
  location: DeliveryLocation;
  pilotAreas: PilotAreaDto[];
  isLoading: boolean;
  error: string | null;
  setLocation: (loc: DeliveryLocation) => void;
  selectPilotArea: (pilot: PilotAreaDto) => void;
  checkServiceability: (lat: number, lng: number) => Promise<ServiceabilityResponseDto>;
  refreshPilotAreas: () => Promise<void>;
}

const LocationContext = createContext<LocationContextType | undefined>(undefined);

export const LocationProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [location, setLocation] = useState<DeliveryLocation>(DEFAULT_DELIVERY_LOCATION);
  const [pilotAreas, setPilotAreas] = useState<PilotAreaDto[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    refreshPilotAreas();
  }, []);

  const refreshPilotAreas = async () => {
    try {
      setIsLoading(true);
      const areas = await CustomerApiClient.getPilotAreas();
      setPilotAreas(areas);
      setError(null);
    } catch (err: unknown) {
      // Fallback local pilot areas
      setPilotAreas([
        {
          id: 'pilot-koramangala',
          name: 'Koramangala 5th Block',
          locality: 'Koramangala',
          city: 'Bengaluru',
          centerLat: 12.9352,
          centerLng: 77.6245,
          description: 'Street food cluster with iconic chaats, rolls and filter coffee.',
          isServiceable: true,
        },
        {
          id: 'pilot-indiranagar',
          name: 'Indiranagar 100ft Road',
          locality: 'Indiranagar',
          city: 'Bengaluru',
          centerLat: 12.9719,
          centerLng: 77.6412,
          description: 'Premier food hub with artisanal street snacks, momos and quick bites.',
          isServiceable: true,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const selectPilotArea = (pilot: PilotAreaDto) => {
    setLocation({
      name: pilot.name,
      locality: pilot.locality,
      city: pilot.city,
      latitude: pilot.centerLat,
      longitude: pilot.centerLng,
      isServiceable: pilot.isServiceable,
      serviceZoneName: `${pilot.name}, ${pilot.city}`,
      maxDeliveryMinutes: 25,
    });
  };

  const checkServiceability = async (
    lat: number,
    lng: number,
  ): Promise<ServiceabilityResponseDto> => {
    return CustomerApiClient.checkServiceability(lat, lng);
  };

  return (
    <LocationContext.Provider
      value={{
        location,
        pilotAreas,
        isLoading,
        error,
        setLocation,
        selectPilotArea,
        checkServiceability,
        refreshPilotAreas,
      }}
    >
      {children}
    </LocationContext.Provider>
  );
};

export const useLocation = (): LocationContextType => {
  const context = useContext(LocationContext);
  if (!context) {
    throw new Error('useLocation must be used within a LocationProvider');
  }
  return context;
};
