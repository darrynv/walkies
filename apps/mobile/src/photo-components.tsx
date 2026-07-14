import { Image } from "expo-image";
import { Camera, ChevronLeft, ChevronRight, ImagePlus, Star, Trash2 } from "lucide-react-native";
import { Alert, Pressable, Text, View } from "react-native";
import { choosePhoto, type LocalPhoto, type PhotoSource } from "./media";
import { colors, styles } from "./theme";

function SourceButton({ icon, label, onPress }: { icon: "camera" | "library"; label: string; onPress: () => void }) {
  const Icon = icon === "camera" ? Camera : ImagePlus;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.photoSourceButton, pressed && styles.buttonPressed]}>
      <Icon color={colors.forest} size={20} />
      <Text style={styles.photoSourceLabel}>{label}</Text>
    </Pressable>
  );
}

async function pick(source: PhotoSource, square: boolean, onSelected: (photo: LocalPhoto) => void, onError: (message: string) => void) {
  try {
    const photo = await choosePhoto(source, square);
    if (photo) onSelected(photo);
  } catch (error) {
    onError(error instanceof Error ? error.message : "Walkies could not open this photo.");
  }
}

export function OwnerPortraitEditor({ photo, onChange, onError }: {
  photo: LocalPhoto | null;
  onChange: (photo: LocalPhoto | null) => void;
  onError: (message: string) => void;
}) {
  return (
    <View style={styles.photoEditor}>
      <View style={styles.portraitFrame}>
        {photo ? (
          <Image accessible accessibilityLabel="Your selected profile photo" contentFit="cover" source={photo.uri} style={styles.photoImage} transition={120} />
        ) : (
          <View accessibilityLabel="No profile photo selected" style={styles.photoPlaceholder}>
            <Camera color={colors.leaf} size={30} />
            <Text style={styles.photoPlaceholderText}>No photo yet</Text>
          </View>
        )}
      </View>
      <View style={styles.photoSourceRow}>
        <SourceButton icon="camera" label={photo ? "Retake" : "Take photo"} onPress={() => void pick("camera", true, onChange, onError)} />
        <SourceButton icon="library" label="Choose photo" onPress={() => void pick("library", true, onChange, onError)} />
      </View>
      {photo ? (
        <Pressable accessibilityRole="button" onPress={() => onChange(null)} style={({ pressed }) => [styles.photoTextAction, pressed && styles.buttonPressed]}>
          <Trash2 color={colors.rust} size={17} />
          <Text style={styles.photoRemoveText}>Remove photo</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function DogGalleryEditor({ photos, onChange, onError }: {
  photos: readonly LocalPhoto[];
  onChange: (photos: LocalPhoto[]) => void;
  onError: (message: string) => void;
}) {
  function add(source: PhotoSource) {
    if (photos.length >= 5) {
      Alert.alert("Five photos added", "Remove a photo before adding another.");
      return;
    }
    void pick(source, false, (photo) => onChange([...photos, photo]), onError);
  }

  function move(index: number, offset: number) {
    const destination = index + offset;
    const photo = photos[index];
    if (!photo || destination < 0 || destination >= photos.length) return;
    const reordered = photos.filter((_, candidateIndex) => candidateIndex !== index);
    reordered.splice(destination, 0, photo);
    onChange(reordered);
  }

  return (
    <View style={styles.photoEditor}>
      <Text accessibilityLiveRegion="polite" style={styles.photoCount}>{photos.length} of 5 photos</Text>
      {photos.map((photo, index) => (
        <View key={photo.id} style={styles.galleryRow}>
          <Image accessible accessibilityLabel={index === 0 ? "Cover photo" : `Dog photo ${index + 1}`} contentFit="contain" source={photo.uri} style={styles.galleryImage} transition={120} />
          <View style={styles.galleryActions}>
            <Text style={styles.galleryPosition}>{index === 0 ? "COVER PHOTO" : `PHOTO ${index + 1}`}</Text>
            <View style={styles.galleryActionRow}>
              {index > 0 ? (
                <Pressable accessibilityLabel={index === 1 ? "Make cover photo" : "Move photo earlier"} accessibilityRole="button" onPress={() => move(index, -1)} style={({ pressed }) => [styles.photoIconButton, pressed && styles.buttonPressed]}>
                  {index === 1 ? <Star color={colors.forest} size={19} /> : <ChevronLeft color={colors.forest} size={20} />}
                </Pressable>
              ) : null}
              {index < photos.length - 1 ? (
                <Pressable accessibilityLabel="Move photo later" accessibilityRole="button" onPress={() => move(index, 1)} style={({ pressed }) => [styles.photoIconButton, pressed && styles.buttonPressed]}>
                  <ChevronRight color={colors.forest} size={20} />
                </Pressable>
              ) : null}
              <Pressable accessibilityLabel={`Remove dog photo ${index + 1}`} accessibilityRole="button" onPress={() => onChange(photos.filter((candidate) => candidate.id !== photo.id))} style={({ pressed }) => [styles.photoIconButton, pressed && styles.buttonPressed]}>
                <Trash2 color={colors.rust} size={18} />
              </Pressable>
            </View>
          </View>
        </View>
      ))}
      {photos.length < 5 ? (
        <View style={styles.photoSourceRow}>
          <SourceButton icon="camera" label="Take photo" onPress={() => add("camera")} />
          <SourceButton icon="library" label="Choose photo" onPress={() => add("library")} />
        </View>
      ) : null}
    </View>
  );
}