// import { Ionicons } from "@expo/vector-icons";
// import { CameraView, useCameraPermissions } from "expo-camera";
// import { router } from "expo-router";
// import React, { useContext, useEffect, useRef, useState } from "react";
// import { useTranslation } from "react-i18next";
// import {
//   FlatList,
//   Image,
//   StyleSheet,
//   Text,
//   TouchableOpacity,
//   View,
// } from "react-native";
// import { useSafeAreaInsets } from "react-native-safe-area-context";
// import { GlobalContextData } from "../context/GlobalContext";
// import { Colors } from "../utils/colors";
// import { FONTS } from "../utils/storeData";

// export default function CustomCamera({ navigation, route }: any) {
//   const params = route?.params || {};
//   const { Data, selectReason, } = params;
//   const [permission, requestPermission] = useCameraPermissions();
//   const cameraRef = useRef<any>(null);
//   const [photos, setPhotos] = useState<any[]>([]);
//   const [torch, setTorch] = useState(false);
//   const { t } = useTranslation();
//   const insets = useSafeAreaInsets();
//   const { DeliveyDataSave, setDeliveyDataSave } = useContext(GlobalContextData)
//   const { PickUpDataSave, setPickUpDataSave } = useContext(GlobalContextData)

//   const takePhoto = async () => {
//     if (cameraRef.current) {
//       const photo = await cameraRef.current?.takePictureAsync({ quality: 0.8 });
//       setPhotos((prev: any) => [...prev, photo.uri]);
//     }
//   };

//   const done = () => {
//     if (route?.params?.from === "Pickup") {
//       console.log("enter in Pickup");

//       PickUpDataSave?.setData?.([...photos]);
//     } else {
//       // Default — save photos to delivery data context
//       DeliveyDataSave?.setData?.([...photos]);
//     }
//     cameraRef.current?.resumePreview();

//     router.back()
//   };
//   // const done = () => {
//   //   DeliveyDataSave?.setData([...photos])
//   //   navigation.goBack();
//   // };

//   useEffect(() => {
//     requestPermission();
//   }, []);

//   if (!permission?.granted) {
//     return (
//       <View
//         style={[
//           styles.container,
//           { paddingTop: insets.top, paddingBottom: insets.bottom },
//         ]}
//       >
//         <View style={styles.card}>
//           <Text style={styles.title}>{t("Camera Permission Needed")}</Text>
//           <Text style={styles.message}>
//             {t(
//               "We need your permission to access the camera for taking photos."
//             )}
//           </Text>

//           <TouchableOpacity
//             activeOpacity={0.8}
//             style={styles.allowButton}
//             onPress={requestPermission}
//           >
//             <Text style={styles.allowText}>{t("Grant Permission")}</Text>
//           </TouchableOpacity>
//         </View>
//       </View>
//     );
//   }

//   return (
//     <View style={{ flex: 1, backgroundColor: "#000" }}>
//       <CameraView
//         ref={cameraRef}
//         style={{ flex: 1 }}
//         facing="back"
//         enableTorch={torch}
//       />

//       <TouchableOpacity
//         style={styles.flashButton}
//         onPress={() => setTorch(!torch)}
//         activeOpacity={0.8}
//       >
//         <Ionicons
//           name={torch ? "flash" : "flash-off"}
//           size={28}
//           color={torch ? Colors.white : Colors.litegray}
//         />
//       </TouchableOpacity>

//       <FlatList
//         data={photos}
//         horizontal
//         keyExtractor={(_, i) => i.toString()}
//         showsHorizontalScrollIndicator={false}
//         bounces={false}
//         contentContainerStyle={{ paddingLeft: 10, paddingRight: 25 }}
//         style={{ position: "absolute", bottom: 100 }}
//         renderItem={({ item }) => (
//           <Image source={{ uri: item }} style={styles.AllClickImage} />
//         )}
//       />

//       <TouchableOpacity
//         onPress={takePhoto}
//         activeOpacity={0.8}
//         style={styles.captureOuter}
//       >
//         <View style={styles.captureInner} />
//       </TouchableOpacity>

//       <TouchableOpacity
//         disabled={!(photos?.length > 0)}
//         onPress={done}
//         style={[
//           styles.DoneBtn,
//           photos?.length > 0 && { backgroundColor: Colors.primary },
//         ]}
//       >
//         <Text style={styles.Text}>
//           {t("Done")} ({photos.length})
//         </Text>
//       </TouchableOpacity>
//     </View>
//   );
// }

// const styles = StyleSheet.create({
//   container: {
//     flex: 1,
//     backgroundColor: Colors.gray,
//     justifyContent: "center",
//     alignItems: "center",
//     paddingHorizontal: 20,
//   },
//   captureOuter: {
//     position: "absolute",
//     bottom: 30,
//     alignSelf: "center",
//     width: 60,
//     height: 60,
//     borderRadius: 40,
//     backgroundColor: "rgba(255,255,255,0.2)",
//     justifyContent: "center",
//     alignItems: "center",
//     borderWidth: 3,
//     borderColor: Colors.white,
//     shadowColor: Colors.black,
//     shadowOffset: { width: 0, height: 4 },
//     shadowOpacity: 0.3,
//     shadowRadius: 6,
//     elevation: 8,
//   },

//   captureInner: {
//     width: 40,
//     height: 40,
//     backgroundColor: Colors.white,
//     borderRadius: 30,
//   },
//   card: {
//     backgroundColor: Colors.white,
//     borderRadius: 20,
//     paddingVertical: 30,
//     paddingHorizontal: 25,
//     alignItems: "center",
//     width: "90%",
//     shadowColor: Colors.black,
//     shadowOpacity: 0.1,
//     shadowRadius: 6,
//     elevation: 3,
//   },
//   AllClickImage: {
//     width: 80,
//     height: 80,
//     marginRight: 8,
//     borderRadius: 10,
//     borderWidth: 2,
//     borderColor: Colors.white,
//   },
//   DoneBtn: {
//     position: "absolute",
//     top: 40,
//     right: 20,
//     backgroundColor: "rgba(255,255,255,0.3)",
//     padding: 10,
//     borderRadius: 10,
//   },
//   flashButton: {
//     position: "absolute",
//     top: 40,
//     left: 20,
//     backgroundColor: "rgba(255,255,255,0.2)",
//     padding: 10,
//     borderRadius: 10,
//   },
//   title: {
//     fontFamily: FONTS.SemiBold,
//     fontSize: 20,
//     color: Colors.black,
//     textAlign: "center",
//     marginBottom: 10,
//   },
//   Text: {
//     color: Colors.white,
//     fontSize: 16,
//   },
//   message: {
//     fontFamily: FONTS.Regular,
//     fontSize: 15,
//     color: Colors.litegray,
//     textAlign: "center",
//     marginBottom: 25,
//   },
//   allowButton: {
//     backgroundColor: Colors.green,
//     borderRadius: 12,
//     paddingVertical: 12,
//     paddingHorizontal: 25,
//     width: "80%",
//     alignItems: "center",
//     marginBottom: 10,
//   },
//   allowText: {
//     color: Colors.white,
//     fontFamily: FONTS.Medium,
//     fontSize: 16,
//   },
//   cancelButton: {
//     backgroundColor: Colors.litegray,
//     borderRadius: 12,
//     paddingVertical: 12,
//     paddingHorizontal: 25,
//     width: "80%",
//     alignItems: "center",
//   },
//   cancelText: {
//     color: Colors.black,
//     fontFamily: FONTS.Medium,
//     fontSize: 15,
//   },
// });
import { Ionicons } from "@expo/vector-icons";
import { CameraView, useCameraPermissions, useMicrophonePermissions } from "expo-camera";
import * as FileSystem from "expo-file-system/legacy";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import React, { useCallback, useContext, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { GlobalContextData } from "../context/GlobalContext";
import {
  runLatestDeliveryCameraSetData,
  runLatestPickupCameraSetData,
} from "../context/ParcelVerifySessionContext";
import { Colors } from "../utils/colors";
import { unlockParcelCameraCallback } from "../utils/parcelVerifyCameraReturn";
import { FONTS } from "../utils/storeData";

/** Soft cap so gallery multi-select stays responsive while processing/resizing. */
const GALLERY_SELECTION_LIMIT = 10;

const PHOTO_WIDTH = 460;
const PHOTO_HEIGHT = 960;
const PHOTO_QUALITY = 0.82;
const PHOTO_QUALITY_PERCENT = 82;
const SHARPEN_AMOUNT = 0.25;
const GALLERY_PROCESS_CONCURRENCY = Platform.OS === "ios" ? 2 : 1;

/** Resizes with expo-image-manipulator only; used when Skia is unavailable. */
async function resizeWithManipulator(
  uri: string,
  width: number,
  height: number,
): Promise<string | null> {
  const context = ImageManipulator.manipulate(uri);
  try {
    context.resize({ width, height });
    const rendered = await context.renderAsync();
    const result = await rendered.saveAsync({
      compress: PHOTO_QUALITY,
      format: SaveFormat.JPEG,
    });
    rendered.release();
    return result.uri || null;
  } catch {
    return null;
  } finally {
    context.release();
  }
}

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  mapper: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let nextIndex = 0;

  const worker = async () => {
    while (nextIndex < items.length) {
      const current = nextIndex;
      nextIndex += 1;
      results[current] = await mapper(items[current], current);
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, () => worker()),
  );
  return results;
}

/**
 * Saves the photo as exactly 460×960: scaled down to fit (never cropped or stretched)
 * and centered on a black background. Falls back to the scaled photo without bars,
 * then to the original, if a step fails.
 */
async function resizePhotoToFixedSize(uri: string): Promise<string> {
  const context = ImageManipulator.manipulate(uri);
  let intermediateUri = uri;
  let targetWidth = PHOTO_WIDTH;
  let targetHeight = PHOTO_HEIGHT;
  try {
    const original = await context.renderAsync();
    const scale = Math.min(
      PHOTO_WIDTH / original.width,
      PHOTO_HEIGHT / original.height,
      1,
    );
    targetWidth = Math.max(1, Math.round(original.width * scale));
    targetHeight = Math.max(1, Math.round(original.height * scale));

    if (scale < 1) {
      context.resize({ width: targetWidth, height: targetHeight });
    }
    const resized = await context.renderAsync();
    const saved = await resized.saveAsync({
      compress: PHOTO_QUALITY,
      format: SaveFormat.JPEG,
    });
    original.release();
    resized.release();
    intermediateUri = saved.uri || uri;
  } catch {
    return uri;
  } finally {
    context.release();
  }

  const fallback = async () =>
    (await resizeWithManipulator(intermediateUri, targetWidth, targetHeight)) ||
    intermediateUri ||
    uri;

  try {
    // Required lazily so builds without the Skia native module still get a resized photo.
    const { Skia, ImageFormat, FilterMode, MipmapMode, TileMode } =
      require("@shopify/react-native-skia") as typeof import("@shopify/react-native-skia");
    const encoded = await Skia.Data.fromURI(intermediateUri);
    const image = Skia.Image.MakeImageFromEncoded(encoded);
    const scaledSurface = Skia.Surface.Make(targetWidth, targetHeight);
    const surface = Skia.Surface.Make(PHOTO_WIDTH, PHOTO_HEIGHT);
    if (!image || !scaledSurface || !surface) return await fallback();

    scaledSurface.getCanvas().drawImageRectOptions(
      image,
      Skia.XYWHRect(0, 0, image.width(), image.height()),
      Skia.XYWHRect(0, 0, targetWidth, targetHeight),
      FilterMode.Linear,
      MipmapMode.Linear,
    );
    scaledSurface.flush();
    const scaled = scaledSurface.makeImageSnapshot();

    // Mild sharpening restores the crispness lost while downscaling.
    const sharpenPaint = Skia.Paint();
    sharpenPaint.setImageFilter(
      Skia.ImageFilter.MakeMatrixConvolution(
        3,
        3,
        [0, -SHARPEN_AMOUNT, 0, -SHARPEN_AMOUNT, 1 + 4 * SHARPEN_AMOUNT, -SHARPEN_AMOUNT, 0, -SHARPEN_AMOUNT, 0],
        1,
        0,
        1,
        1,
        TileMode.Clamp,
        false,
      ),
    );

    const canvas = surface.getCanvas();
    canvas.drawColor(Skia.Color("black"));
    canvas.drawImage(
      scaled,
      Math.round((PHOTO_WIDTH - targetWidth) / 2),
      Math.round((PHOTO_HEIGHT - targetHeight) / 2),
      sharpenPaint,
    );
    surface.flush();
    const snapshot = surface.makeImageSnapshot();
    const jpegBase64 = snapshot.encodeToBase64(ImageFormat.JPEG, PHOTO_QUALITY_PERCENT);
    image.dispose();
    scaled.dispose();
    snapshot.dispose();
    scaledSurface.dispose();
    surface.dispose();
    if (!jpegBase64) return await fallback();

    const outUri = `${FileSystem.cacheDirectory}photo_${Date.now()}_${Math.round(Math.random() * 1e6)}.jpg`;
    await FileSystem.writeAsStringAsync(outUri, jpegBase64, {
      encoding: FileSystem.EncodingType.Base64,
    });
    if (intermediateUri !== uri) {
      FileSystem.deleteAsync(intermediateUri, { idempotent: true }).catch(() => {});
    }
    return outUri;
  } catch {
    return await fallback();
  }
}

export default function CustomCamera({ navigation, route }: any) {
  const params = route?.params || {};



  const { Data, selectReason, maxDuration = 15 } = params;
  const minPhotos = Number(params?.minPhotos) > 0 ? Number(params.minPhotos) : 3;
  const photoOnly = Boolean(params?.photoOnly);

  const [permission, requestPermission] = useCameraPermissions();
  const [micPermission, requestMicPermission] = useMicrophonePermissions();
  const cameraRef = useRef<any>(null);
  const [photos, setPhotos] = useState<any[]>([]);
  const [videos, setVideos] = useState<any[]>([]);
  const [torch, setTorch] = useState(false);
  const [isVideoMode, setIsVideoMode] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [isCameraSwitching, setIsCameraSwitching] = useState(false);
  const [isPickingGallery, setIsPickingGallery] = useState(false);
  const [isTakingPhoto, setIsTakingPhoto] = useState(false);
  const [isDoneSubmitting, setIsDoneSubmitting] = useState(false);

  const isRecordingRef = useRef(false);
  const isTakingPhotoRef = useRef(false);
  const isPickingGalleryRef = useRef(false);
  const isDoneSubmittingRef = useRef(false);
  const photosRef = useRef<any[]>([]);
  const videosRef = useRef<any[]>([]);
  const timerRef = useRef<any>(null);
  const switchLockRef = useRef<any>(null);

  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { DeliveyDataSave, setDeliveyDataSave } = useContext(GlobalContextData);
  const { PickUpDataSave, setPickUpDataSave } = useContext(GlobalContextData);

  const switchTranslate = useSharedValue(0);

  const animatedThumb = useAnimatedStyle(() => ({
    transform: [{ translateX: withTiming(switchTranslate.value, { duration: 250 }) }],
  }));

  const formatSeconds = (secs: number) => {
    const m = Math.floor(secs / 60).toString().padStart(2, "0");
    const s = (secs % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  const isDoneEnabled = photoOnly
    ? photos.length >= minPhotos
    : videos.length >= 1 || photos.length >= minPhotos;

  const validationHint = (() => {
    if (isDoneEnabled) return null;
    if (!photoOnly && isVideoMode) {
      return t("Please record at least 1 video");
    }
    if (photos.length === 0) {
      return minPhotos === 1
        ? t("Please take at least 1 photo")
        : t("Please take at least 3 photos");
    }
    return `${minPhotos - photos.length} ${t("more photo(s) needed")}`;
  })();

  const toggleMode = useCallback(() => {
    if (isRecordingRef.current || isCameraSwitching) return;

    const next = !isVideoMode;
    setIsVideoMode(next);
    switchTranslate.value = next ? 72 : 0;

    setIsCameraSwitching(true);
    if (switchLockRef.current) clearTimeout(switchLockRef.current);
    switchLockRef.current = setTimeout(() => {
      setIsCameraSwitching(false);
    }, 800);

    if (next && !micPermission?.granted) {
      requestMicPermission();
    }
  }, [isVideoMode, isCameraSwitching, micPermission]);

  const takePhoto = useCallback(async () => {
    if (
      !cameraRef.current ||
      isCameraSwitching ||
      isRecordingRef.current ||
      isTakingPhotoRef.current ||
      isPickingGalleryRef.current ||
      isDoneSubmittingRef.current
    ) {
      return;
    }

    isTakingPhotoRef.current = true;
    setIsTakingPhoto(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.8,
        skipProcessing: true,
        exif: false,
      });

      if (photo?.uri) {
        const resizedUri = await resizePhotoToFixedSize(photo.uri);
        setPhotos((prev) => {
          const next = [...prev, resizedUri];
          photosRef.current = next;
          return next;
        });
      }
    } catch (e) {
      // capture failed
    } finally {
      isTakingPhotoRef.current = false;
      setIsTakingPhoto(false);
    }
  }, [isCameraSwitching]);

  /**
   * Gallery picks merge into the same `photos` list as shutter captures so Done /
   * upload queues stay unchanged for every Camera entry point (all TMS slides).
   */
  const pickFromGallery = useCallback(async () => {
    if (
      isRecordingRef.current ||
      isCameraSwitching ||
      isTakingPhotoRef.current ||
      isPickingGalleryRef.current ||
      isDoneSubmittingRef.current
    ) {
      return;
    }

    isPickingGalleryRef.current = true;
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          t("Permission required"),
          t("Permission required to access gallery"),
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsMultipleSelection: true,
        selectionLimit: GALLERY_SELECTION_LIMIT,
        // quality 1 + Current skips iOS picker re-encode; we resize after pick.
        quality: 1,
        exif: false,
        preferredAssetRepresentationMode:
          ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Current,
      });

      if (result.canceled || !result.assets?.length) return;

      // Show overlay only while resizing — not while the native picker is open.
      setIsPickingGallery(true);
      const assets = result.assets.filter((asset) => Boolean(asset?.uri));
      const resizedResults = await mapWithConcurrency(
        assets,
        GALLERY_PROCESS_CONCURRENCY,
        async (asset) => {
          try {
            return await resizePhotoToFixedSize(asset.uri);
          } catch {
            return null;
          }
        },
      );
      const resizedUris = resizedResults.filter((uri): uri is string => Boolean(uri));

      if (resizedUris.length > 0) {
        setPhotos((prev) => {
          const next = [...prev, ...resizedUris];
          photosRef.current = next;
          return next;
        });
      }
    } catch (e) {
      // gallery pick failed
    } finally {
      isPickingGalleryRef.current = false;
      setIsPickingGallery(false);
    }
  }, [isCameraSwitching, t]);

  const removeMedia = useCallback((uri: string, isVideo: boolean) => {
    if (isDoneSubmittingRef.current) return;
    if (isVideo) {
      setVideos((prev) => {
        const next = prev.filter((item) => item !== uri);
        videosRef.current = next;
        return next;
      });
    } else {
      setPhotos((prev) => {
        const next = prev.filter((item) => item !== uri);
        photosRef.current = next;
        return next;
      });
    }
  }, []);

  const startRecording = useCallback(async () => {
    if (!cameraRef.current || isRecordingRef.current || isCameraSwitching) return;

    let isMuted = !micPermission?.granted;
    if (!micPermission?.granted) {
      try {
        const result = await requestMicPermission();
        isMuted = !result?.granted;
      } catch (_) {
        isMuted = true;
      }
    }

    isRecordingRef.current = true;
    setIsRecording(true);
    setRecordingSeconds(0);

    timerRef.current = setInterval(() => {
      setRecordingSeconds((s) => s + 1);
    }, 1000);

    try {
      const video = await cameraRef.current.recordAsync({
        maxDuration: maxDuration,
        mute: isMuted,
      });
      if (video?.uri) {
        setVideos((prev) => {
          const next = [...prev, video.uri];
          videosRef.current = next;
          return next;
        });
      }
    } catch (e) {
      // recording failed
    } finally {
      clearInterval(timerRef.current);
      timerRef.current = null;
      isRecordingRef.current = false;
      setIsRecording(false);
      setRecordingSeconds(0);
    }
  }, [isCameraSwitching, micPermission, maxDuration]);

  const stopRecording = useCallback(() => {
    if (cameraRef.current && isRecordingRef.current) {
      try {
        cameraRef.current.stopRecording();
      } catch (e) {
        // stop failed
      }
    }
  }, []);

  const handleCapture = useCallback(() => {
    if (isCameraSwitching || isPickingGalleryRef.current || isDoneSubmittingRef.current) return;
    if (isVideoMode) {
      if (isRecordingRef.current) {
        stopRecording();
      } else {
        startRecording();
      }
    } else {
      takePhoto();
    }
  }, [isVideoMode, isCameraSwitching, stopRecording, startRecording, takePhoto]);

  const done = useCallback(async () => {
    if (
      !isDoneEnabled ||
      isDoneSubmittingRef.current ||
      isPickingGalleryRef.current ||
      isTakingPhotoRef.current
    ) {
      return;
    }

    isDoneSubmittingRef.current = true;
    setIsDoneSubmitting(true);

    try {
      if (isRecordingRef.current) stopRecording();
      const allMedia = [...photosRef.current, ...videosRef.current];
      if (allMedia.length === 0) {
        isDoneSubmittingRef.current = false;
        setIsDoneSubmitting(false);
        return;
      }
      console.log('[CustomCamera] done', {
        from: route?.params?.from,
        count: allMedia.length,
      });
      if (route?.params?.from === "Pickup") {
        const ran = runLatestPickupCameraSetData(allMedia);
        if (ran === undefined) {
          await PickUpDataSave?.setData?.(allMedia);
        } else if (ran && typeof (ran as any)?.then === 'function') {
          await ran;
        }
      } else {
        const ran = runLatestDeliveryCameraSetData(allMedia);
        if (ran === undefined) {
          await DeliveyDataSave?.setData?.(allMedia);
        } else if (ran && typeof (ran as any)?.then === 'function') {
          await ran;
        }
      }
      cameraRef.current?.resumePreview?.();
      router.back();
    } catch (e) {
      isDoneSubmittingRef.current = false;
      setIsDoneSubmitting(false);
    }
  }, [
    stopRecording,
    isDoneEnabled,
    DeliveyDataSave,
    PickUpDataSave,
    route?.params?.from,
  ]);

  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);

  useEffect(() => {
    videosRef.current = videos;
  }, [videos]);

  useEffect(() => {
    requestPermission();
  }, []);

  useEffect(() => {
    if (isRecording && recordingSeconds >= maxDuration) {
      stopRecording();
    }
  }, [recordingSeconds]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (switchLockRef.current) clearTimeout(switchLockRef.current);
      unlockParcelCameraCallback();
    };
  }, []);

  const totalMedia = photos.length + videos.length;
  const allMediaList = [
    ...photos.map((uri) => ({ uri, isVideo: false })),
    ...videos.map((uri) => ({ uri, isVideo: true })),
  ];

  if (!permission?.granted) {
    return (
      <View
        style={[
          styles.container,
          { paddingTop: insets.top, paddingBottom: insets.bottom },
        ]}
      >
        <View style={styles.card}>
          <Text style={styles.title}>{t("Camera Permission Needed")}</Text>
          <Text style={styles.message}>
            {t("We need your permission to access the camera for taking photos.")}
          </Text>
          <TouchableOpacity
            activeOpacity={0.8}
            style={styles.allowButton}
            onPress={requestPermission}
          >
            <Text style={styles.allowText}>{t("Grant Permission")}</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: "#000" }}>
      <CameraView
        ref={cameraRef}
        style={{ flex: 1 }}
        facing="back"
        enableTorch={torch}
        mode={isVideoMode ? "video" : "picture"}
      />

      {(isCameraSwitching || isPickingGallery || isTakingPhoto || isDoneSubmitting) && (
        <View style={styles.switchingOverlay}>
          <ActivityIndicator size="small" color={Colors.white} />
          {isPickingGallery || isTakingPhoto || isDoneSubmitting ? (
            <Text style={styles.pickingText}>{t("Loading...")}</Text>
          ) : null}
        </View>
      )}

      <TouchableOpacity
        style={[styles.flashButton, { top: insets.top + 10 }]}
        onPress={() => setTorch((prev) => !prev)}
        activeOpacity={0.8}
        disabled={isRecording || isPickingGallery || isDoneSubmitting}
      >
        <Ionicons
          name={torch ? "flash" : "flash-off"}
          size={28}
          color={torch ? Colors.white : Colors.litegray}
        />
      </TouchableOpacity>

      <TouchableOpacity
        disabled={
          !isDoneEnabled ||
          isPickingGallery ||
          isTakingPhoto ||
          isDoneSubmitting
        }
        onPress={done}
        style={[
          styles.DoneBtn,
          { top: insets.top + 10 },
          isDoneEnabled && !isDoneSubmitting && { backgroundColor: Colors.primary },
        ]}
      >
        <Text style={styles.Text}>
          {isDoneSubmitting ? t("Loading...") : `${t("Done")} (${totalMedia})`}
        </Text>
      </TouchableOpacity>

      {isRecording && (
        <View style={[styles.timerContainer, { top: insets.top + 10 }]}>
          <View style={styles.recDot} />
          <Text style={styles.timerText}>
            {formatSeconds(recordingSeconds)} / {formatSeconds(maxDuration)}
          </Text>
        </View>
      )}

      {validationHint && !isRecording && !isPickingGallery && (
        <View style={[styles.validationHintContainer, { top: insets.top + 60 }]}>
          <Text style={styles.validationHintText}>{validationHint}</Text>
        </View>
      )}

      {allMediaList.length > 0 && (
        <FlatList
          data={allMediaList}
          horizontal
          keyExtractor={(item, i) => `${item.isVideo ? "v" : "p"}-${item.uri}-${i}`}
          showsHorizontalScrollIndicator={false}
          bounces={false}
          contentContainerStyle={styles.thumbnailListContent}
          style={[styles.thumbnailList, { bottom: insets.bottom + 152 }]}
          renderItem={({ item }: any) => (
            <View style={styles.thumbWrap}>
              {item.isVideo ? (
                <View style={[styles.AllClickImage, styles.videoThumb]}>
                  <Ionicons name="videocam" size={26} color={Colors.white} />
                </View>
              ) : (
                <Image source={{ uri: item.uri }} style={styles.AllClickImage} />
              )}
              <TouchableOpacity
                style={styles.thumbRemoveBtn}
                onPress={() => removeMedia(item.uri, item.isVideo)}
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                activeOpacity={0.8}
                disabled={isRecording || isPickingGallery || isDoneSubmitting}
              >
                <View style={styles.thumbRemoveInner}>
                  <Ionicons name="close" size={14} color={Colors.white} />
                </View>
              </TouchableOpacity>
            </View>
          )}
        />
      )}

      {!photoOnly ? (
        <View style={[styles.switchContainer, { bottom: insets.bottom + 96 }]}>
          <TouchableOpacity
            onPress={toggleMode}
            activeOpacity={0.9}
            style={styles.switchTrack}
            disabled={isRecording || isCameraSwitching || isPickingGallery || isDoneSubmitting}
          >
            <Animated.View style={[styles.switchThumb, animatedThumb]} />
            <View style={styles.switchLabelLeft}>
              <Ionicons
                name="camera"
                size={14}
                color={isVideoMode ? "rgba(255,255,255,0.45)" : Colors.white}
              />
              <Text
                style={[
                  styles.switchLabelText,
                  { color: isVideoMode ? "rgba(255,255,255,0.45)" : Colors.white },
                ]}
              >
                {t("Photo")}
              </Text>
            </View>
            <View style={styles.switchLabelRight}>
              <Ionicons
                name="videocam"
                size={14}
                color={!isVideoMode ? "rgba(255,255,255,0.45)" : Colors.white}
              />
              <Text
                style={[
                  styles.switchLabelText,
                  { color: !isVideoMode ? "rgba(255,255,255,0.45)" : Colors.white },
                ]}
              >
                {t("Video")}
              </Text>
            </View>
          </TouchableOpacity>
        </View>
      ) : null}

      <View style={[styles.bottomControls, { bottom: insets.bottom + 24 }]}>
        <TouchableOpacity
          onPress={pickFromGallery}
          activeOpacity={0.8}
          disabled={isRecording || isCameraSwitching || isPickingGallery || isDoneSubmitting}
          style={[
            styles.galleryButton,
            (isRecording || isCameraSwitching || isPickingGallery || isDoneSubmitting) && {
              opacity: 0.4,
            },
          ]}
          accessibilityRole="button"
          accessibilityLabel={t("Gallery")}
        >
          <Ionicons name="images" size={26} color={Colors.white} />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={handleCapture}
          activeOpacity={0.8}
          disabled={isCameraSwitching || isPickingGallery || isDoneSubmitting}
          style={[
            styles.captureOuter,
            isRecording && styles.captureRecording,
            (isCameraSwitching || isPickingGallery || isDoneSubmitting) && { opacity: 0.4 },
          ]}
        >
          {isRecording ? (
            <View style={styles.stopInner} />
          ) : (
            <View
              style={[
                styles.captureInner,
                isVideoMode && { backgroundColor: "#FF3B30" },
              ]}
            />
          )}
        </TouchableOpacity>

        {/* Spacer keeps shutter centered opposite the gallery button */}
        <View style={styles.galleryButtonSpacer} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.gray,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  bottomControls: {
    position: "absolute",
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 36,
  },
  galleryButton: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.2)",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.55)",
  },
  galleryButtonSpacer: {
    width: 52,
    height: 52,
  },
  captureOuter: {
    width: 60,
    height: 60,
    borderRadius: 40,
    backgroundColor: "rgba(255,255,255,0.2)",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 3,
    borderColor: Colors.white,
    shadowColor: Colors.black,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 8,
  },
  captureRecording: {
    borderColor: "#FF3B30",
    backgroundColor: "rgba(255,59,48,0.15)",
  },
  captureInner: {
    width: 40,
    height: 40,
    backgroundColor: Colors.white,
    borderRadius: 30,
  },
  stopInner: {
    width: 22,
    height: 22,
    backgroundColor: "#FF3B30",
    borderRadius: 4,
  },
  card: {
    backgroundColor: Colors.white,
    borderRadius: 20,
    paddingVertical: 30,
    paddingHorizontal: 25,
    alignItems: "center",
    width: "90%",
    shadowColor: Colors.black,
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 3,
  },
  thumbnailList: {
    position: "absolute",
    left: 0,
    right: 0,
    // Explicit height so padded close badges are never clipped by FlatList.
    height: 98,
  },
  thumbnailListContent: {
    paddingLeft: 12,
    paddingRight: 12,
    paddingTop: 8,
    paddingBottom: 2,
    alignItems: "flex-start",
  },
  thumbWrap: {
    width: 88,
    height: 88,
    marginRight: 10,
    position: "relative",
  },
  AllClickImage: {
    width: 80,
    height: 80,
    marginTop: 8,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: Colors.white,
  },
  thumbRemoveBtn: {
    position: "absolute",
    top: 0,
    right: 0,
    zIndex: 2,
    elevation: 3,
  },
  thumbRemoveInner: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "rgba(0,0,0,0.72)",
    borderWidth: 1.5,
    borderColor: Colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  videoThumb: {
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    alignItems: "center",
  },
  pickingText: {
    marginTop: 10,
    color: Colors.white,
    fontSize: 13,
    fontFamily: FONTS.Medium,
  },
  DoneBtn: {
    position: "absolute",
    right: 20,
    backgroundColor: "rgba(255,255,255,0.3)",
    padding: 10,
    borderRadius: 10,
  },
  flashButton: {
    position: "absolute",
    left: 20,
    backgroundColor: "rgba(255,255,255,0.2)",
    padding: 10,
    borderRadius: 10,
  },
  switchingOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.35)",
    zIndex: 20,
  },
  timerContainer: {
    position: "absolute",
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.5)",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    gap: 7,
  },
  recDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#FF3B30",
  },
  timerText: {
    color: Colors.white,
    fontSize: 15,
    fontFamily: FONTS.SemiBold,
    letterSpacing: 1,
  },
  validationHintContainer: {
    position: "absolute",
    alignSelf: "center",
    backgroundColor: "rgba(0,0,0,0.55)",
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
  },
  validationHintText: {
    color: Colors.white,
    fontSize: 13,
    fontFamily: FONTS.Medium,
    textAlign: "center",
  },
  switchContainer: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
  },
  switchTrack: {
    width: 150,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.18)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 6,
    overflow: "hidden",
  },
  switchThumb: {
    position: "absolute",
    left: 3,
    width: 72,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255,255,255,0.28)",
  },
  switchLabelLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    zIndex: 1,
    width: 65,
    justifyContent: "center",
  },
  switchLabelRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    zIndex: 1,
    width: 65,
    justifyContent: "center",
  },
  switchLabelText: {
    fontSize: 13,
    fontFamily: FONTS.Medium,
  },
  title: {
    fontFamily: FONTS.SemiBold,
    fontSize: 20,
    color: Colors.black,
    textAlign: "center",
    marginBottom: 10,
  },
  Text: {
    color: Colors.white,
    fontSize: 16,
  },
  message: {
    fontFamily: FONTS.Regular,
    fontSize: 15,
    color: Colors.litegray,
    textAlign: "center",
    marginBottom: 25,
  },
  allowButton: {
    backgroundColor: Colors.green,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 25,
    width: "80%",
    alignItems: "center",
    marginBottom: 10,
  },
  allowText: {
    color: Colors.white,
    fontFamily: FONTS.Medium,
    fontSize: 16,
  },
  cancelButton: {
    backgroundColor: Colors.litegray,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 25,
    width: "80%",
    alignItems: "center",
  },
  cancelText: {
    color: Colors.black,
    fontFamily: FONTS.Medium,
    fontSize: 15,
  },
});