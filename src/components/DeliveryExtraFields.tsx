import { GlobalContextData } from '@/src/context/GlobalContext';
import { openAppSettings } from '@/src/hooks/useUserGPS';
import { Colors } from '@/src/utils/colors';
import { fetchCurrentLocationText } from '@/src/utils/currentLocationText';
import type { DeliveryCoords } from '@/src/utils/deliveryExtraFields';
import { resolveGoogleMapsApiKey } from '@/src/utils/googleMapsApiKey';
import {
  autocompletePlaces,
  createPlacesSessionToken,
  getPlaceDetails,
  type PlaceSuggestion,
} from '@/src/utils/googlePlaces';
import {
  HOUSE_NUMBER_QUESTION_TEXT,
  LOCATION_QUESTION_TEXT,
} from '@/src/utils/parcelCommentRules';
import { FONTS } from '@/src/utils/storeData';
import { Ionicons } from '@expo/vector-icons';
import React, {
  memo,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

type Props = {
  /** Popup visibility. The location is auto-fetched each time this turns true. */
  active?: boolean;
  showLocation: boolean;
  showHouseNumber: boolean;
  location: string;
  setLocation: (value: string) => void;
  houseNumber: string;
  setHouseNumber: (value: string) => void;
  /**
   * Coordinates that belong to the location text:
   * a picked suggestion's place, otherwise the driver's current GPS.
   */
  onCoordsChange?: (coords: DeliveryCoords) => void;
};

type LocationStatus = 'idle' | 'loading' | 'success' | 'error';
type Picked = { text: string; latitude: number; longitude: number } | null;

const SUGGEST_DEBOUNCE_MS = 350;

/**
 * House number / location fields for delivery labels
 * ("Afgeleverd bij de buren" / "Afgeleverd anders").
 * Shared by the Filter/Details comment popup and the Scanner comment popup.
 *
 * Location: current position + address are fetched automatically when the
 * popup opens (button = try again). Typing shows Google place suggestions.
 */
function DeliveryExtraFields({
  active = true,
  showLocation,
  showHouseNumber,
  location,
  setLocation,
  houseNumber,
  setHouseNumber,
  onCoordsChange,
}: Props) {
  const { t } = useTranslation();
  const { GOOGLE_API_KEY } = useContext(GlobalContextData) as any;

  const [status, setStatus] = useState<LocationStatus>('idle');
  const [fetchError, setFetchError] = useState('');
  const [needsSettings, setNeedsSettings] = useState(false);
  const [fetchedText, setFetchedText] = useState('');
  const [addressMissing, setAddressMissing] = useState(false);
  const [gps, setGps] = useState<DeliveryCoords>(null);
  const [picked, setPicked] = useState<Picked>(null);
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);

  const mountedRef = useRef(true);
  const busyRef = useRef(false);
  const autoDoneRef = useRef(false);
  const locationRef = useRef(location);
  locationRef.current = location;
  const gpsRef = useRef<DeliveryCoords>(null);
  gpsRef.current = gps;
  const keyRef = useRef('');
  const keyResolvedRef = useRef(false);
  const sessionRef = useRef(createPlacesSessionToken());
  const suggestTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suggestReqRef = useRef(0);
  const onCoordsRef = useRef(onCoordsChange);
  onCoordsRef.current = onCoordsChange;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (suggestTimerRef.current) clearTimeout(suggestTimerRef.current);
    };
  }, []);

  const getKey = useCallback(async (): Promise<string> => {
    if (keyResolvedRef.current && keyRef.current) return keyRef.current;
    const resolved = await resolveGoogleMapsApiKey(GOOGLE_API_KEY);
    keyRef.current = resolved.key;
    keyResolvedRef.current = !!resolved.key;
    return resolved.key;
  }, [GOOGLE_API_KEY]);

  const clearSuggestions = useCallback(() => {
    suggestReqRef.current += 1;
    if (suggestTimerRef.current) {
      clearTimeout(suggestTimerRef.current);
      suggestTimerRef.current = null;
    }
    setSuggestions([]);
  }, []);

  const runFetch = useCallback(
    async (auto: boolean) => {
      if (busyRef.current) return;
      busyRef.current = true;
      setStatus('loading');
      setFetchError('');
      setNeedsSettings(false);
      setAddressMissing(false);
      try {
        const key = await getKey();
        const result = await fetchCurrentLocationText(key);
        if (!mountedRef.current) return;

        if (result.ok) {
          if (result.latitude != null && result.longitude != null) {
            setGps({ latitude: result.latitude, longitude: result.longitude });
          }
          // Auto-fetch never overwrites something the driver typed meanwhile.
          const typed = !!locationRef.current.trim();
          if (result.text) {
            if (!(auto && typed)) {
              setLocation(result.text);
              setFetchedText(result.text);
              setPicked(null);
              clearSuggestions();
            }
          } else if (!typed) {
            setAddressMissing(true);
          }
          setStatus('success');
          return;
        }

        if (result.reason === 'blocked') {
          setFetchError(
            t('Location permission is blocked. Please enable it in settings.'),
          );
          setNeedsSettings(true);
        } else if (result.reason === 'denied') {
          setFetchError(
            t('Please allow location permission to use your current location.'),
          );
        } else if (result.reason === 'services_disabled') {
          setFetchError(t('Please turn on Location Services (GPS).'));
        } else {
          setFetchError(
            t('Could not get your current location. Please try again or type it.'),
          );
        }
        setStatus('error');
      } catch {
        if (!mountedRef.current) return;
        setFetchError(
          t('Could not get your current location. Please try again or type it.'),
        );
        setStatus('error');
      } finally {
        busyRef.current = false;
      }
    },
    [clearSuggestions, getKey, setLocation, t],
  );

  // Auto-fetch once every time the popup opens (location label only).
  useEffect(() => {
    if (!active || !showLocation) {
      autoDoneRef.current = false;
      setStatus('idle');
      setFetchError('');
      setNeedsSettings(false);
      setFetchedText('');
      setAddressMissing(false);
      setGps(null);
      setPicked(null);
      setSuggestions([]);
      return;
    }
    if (autoDoneRef.current) return;
    autoDoneRef.current = true;
    sessionRef.current = createPlacesSessionToken();
    void runFetch(true);
  }, [active, showLocation, runFetch]);

  // Coordinates that match the current text: picked place, else current GPS.
  const useGpsOnly = !picked || picked.text !== location;
  const effLat = useGpsOnly ? gps?.latitude : picked?.latitude;
  const effLng = useGpsOnly ? gps?.longitude : picked?.longitude;
  useEffect(() => {
    if (!showLocation || effLat == null || effLng == null) {
      onCoordsRef.current?.(null);
      return;
    }
    onCoordsRef.current?.({ latitude: effLat, longitude: effLng });
  }, [showLocation, effLat, effLng]);

  const handleLocationChange = useCallback(
    (text: string) => {
      setLocation(text);
      if (suggestTimerRef.current) clearTimeout(suggestTimerRef.current);
      const query = text.trim();
      if (query.length < 3) {
        clearSuggestions();
        return;
      }
      suggestTimerRef.current = setTimeout(async () => {
        const reqId = ++suggestReqRef.current;
        const key = await getKey();
        if (!key) return;
        const list = await autocompletePlaces(
          query,
          key,
          sessionRef.current,
          gpsRef.current,
        );
        if (!mountedRef.current || reqId !== suggestReqRef.current) return;
        setSuggestions(list);
      }, SUGGEST_DEBOUNCE_MS);
    },
    [clearSuggestions, getKey, setLocation],
  );

  const handlePickSuggestion = useCallback(
    async (item: PlaceSuggestion) => {
      const text = item.description || item.main;
      clearSuggestions();
      setLocation(text);
      setFetchedText('');
      setAddressMissing(false);
      const token = sessionRef.current;
      sessionRef.current = createPlacesSessionToken();
      const key = await getKey();
      const details = await getPlaceDetails(item.placeId, key, token);
      if (!mountedRef.current || !details) return;
      setPicked({
        text,
        latitude: details.latitude,
        longitude: details.longitude,
      });
    },
    [clearSuggestions, getKey, setLocation],
  );

  const handleRetry = useCallback(() => {
    clearSuggestions();
    void runFetch(false);
  }, [clearSuggestions, runFetch]);

  if (!showLocation && !showHouseNumber) return null;

  const loading = status === 'loading';
  const failed = status === 'error';
  const showAddedHint =
    status === 'success' && !!fetchedText && location === fetchedText;

  return (
    <View style={styles.wrapper}>
      {showHouseNumber ? (
        <View>
          <Text style={styles.label}>{t(HOUSE_NUMBER_QUESTION_TEXT)}</Text>
          <View style={styles.inputBox}>
            <TextInput
              style={styles.input}
              value={houseNumber}
              onChangeText={setHouseNumber}
              placeholder={t('Enter house number')}
              placeholderTextColor={Colors.darkText}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={12}
              returnKeyType="done"
            />
            <Ionicons name="home-outline" size={20} color={Colors.darkText} />
          </View>
        </View>
      ) : null}

      {showLocation ? (
        <View>
          <Text style={styles.label}>{t(LOCATION_QUESTION_TEXT)}</Text>
          <View style={[styles.inputBox, failed && styles.inputBoxError]}>
            <TextInput
              style={styles.input}
              value={location}
              onChangeText={handleLocationChange}
              onSubmitEditing={clearSuggestions}
              placeholder={
                loading ? t('Fetching current location...') : t('Enter location')
              }
              placeholderTextColor={Colors.darkText}
              returnKeyType="done"
              autoCorrect={false}
            />
            <TouchableOpacity
              style={[styles.actionButton, failed && styles.actionButtonRetry]}
              onPress={handleRetry}
              disabled={loading}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={t('Try again')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              {loading ? (
                <ActivityIndicator size="small" color={Colors.primary} />
              ) : failed ? (
                <Ionicons name="refresh" size={18} color={Colors.white} />
              ) : (
                <Ionicons name="locate" size={22} color={Colors.primary} />
              )}
            </TouchableOpacity>
          </View>

          {suggestions.length > 0 ? (
            <View style={styles.suggestBox}>
              {suggestions.map((item, index) => (
                <TouchableOpacity
                  key={item.placeId}
                  style={[
                    styles.suggestRow,
                    index > 0 && styles.suggestRowBorder,
                  ]}
                  onPress={() => void handlePickSuggestion(item)}
                  activeOpacity={0.6}
                >
                  <Ionicons
                    name="location-outline"
                    size={18}
                    color={Colors.darkText}
                  />
                  <View style={styles.suggestTextWrap}>
                    <Text style={styles.suggestMain} numberOfLines={1}>
                      {item.main}
                    </Text>
                    {item.secondary ? (
                      <Text style={styles.suggestSub} numberOfLines={1}>
                        {item.secondary}
                      </Text>
                    ) : null}
                  </View>
                </TouchableOpacity>
              ))}
              <Text style={styles.attribution}>Powered by Google</Text>
            </View>
          ) : null}

          {failed && fetchError ? (
            <View style={styles.hintRow}>
              <Text style={styles.error}>{fetchError}</Text>
              {needsSettings ? (
                <TouchableOpacity onPress={() => void openAppSettings()}>
                  <Text style={styles.link}>{t('Open settings')}</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}
          {showAddedHint ? (
            <Text style={styles.hint}>
              {t('Current location added. You can edit it.')}
            </Text>
          ) : null}
          {addressMissing && !location.trim() ? (
            <Text style={styles.hint}>
              {t('Address not found. Your GPS position is saved; please type the location.')}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

export default memo(DeliveryExtraFields);

// Input look matches the popup's other inputs (Name field).
const styles = StyleSheet.create({
  wrapper: {
    gap: 8,
    marginTop: 5,
  },
  label: {
    fontSize: 14,
    fontFamily: FONTS.SemiBold,
    color: Colors.black,
  },
  inputBox: {
    width: '100%',
    minHeight: 46,
    backgroundColor: Colors.white,
    paddingHorizontal: 15,
    paddingVertical: Platform.OS === 'android' ? 5 : 10,
    borderRadius: 7,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: 5,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  inputBoxError: {
    borderColor: Colors.red,
  },
  input: {
    flex: 1,
    marginRight: 10,
    fontSize: 14,
    fontFamily: FONTS.Medium,
    color: Colors.black,
  },
  actionButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionButtonRetry: {
    backgroundColor: Colors.red,
  },
  suggestBox: {
    backgroundColor: Colors.white,
    borderRadius: 7,
    marginBottom: 5,
    paddingTop: 2,
    overflow: 'hidden',
  },
  suggestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 15,
    paddingVertical: 10,
  },
  suggestRowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#D9D9D9',
  },
  suggestTextWrap: {
    flex: 1,
  },
  suggestMain: {
    fontSize: 14,
    fontFamily: FONTS.SemiBold,
    color: Colors.black,
  },
  suggestSub: {
    fontSize: 12,
    fontFamily: FONTS.Regular,
    color: Colors.darkText,
    marginTop: 1,
  },
  attribution: {
    alignSelf: 'flex-end',
    fontSize: 10,
    fontFamily: FONTS.Regular,
    color: Colors.darkText,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  hintRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  hint: {
    fontSize: 12,
    fontFamily: FONTS.Regular,
    color: Colors.darkText,
  },
  error: {
    fontSize: 13,
    fontFamily: FONTS.Regular,
    color: Colors.red,
  },
  link: {
    fontSize: 13,
    fontFamily: FONTS.SemiBold,
    color: Colors.primary,
    textDecorationLine: 'underline',
  },
});
