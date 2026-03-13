import React, { useMemo, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';

import { theme } from '../../constants/theme';
import NeonTextInput from '../../components/inputs/NeonTextInput';
import PrimaryButton from '../../components/buttons/PrimaryButton';
import { supabase } from '../../services/supabase';
import { useAuthStore } from '../../store/useAuthStore';

type StepKey = 'personal' | 'vehicle' | 'documents' | 'bank' | 'review';

interface PickedDoc {
  name: string;
  uri: string;
  mimeType?: string | null;
  size?: number | null;
  uploadedUrl?: string;
}

const steps: { key: StepKey; label: string; helper: string }[] = [
  {
    key: 'personal',
    label: 'Personal Details',
    helper: 'Tell us how to address you and where you operate from.',
  },
  {
    key: 'vehicle',
    label: 'Vehicle Information',
    helper: 'Share the vehicle you will be using for deliveries.',
  },
  {
    key: 'documents',
    label: 'Compliance Documents',
    helper: 'Upload mandatory documents for quick verification.',
  },
  {
    key: 'bank',
    label: 'Bank & Payouts',
    helper: 'Add payout details for weekly settlements.',
  },
  {
    key: 'review',
    label: 'Review & Submit',
    helper: 'Confirm everything looks right before submitting.',
  },
];

const ProfileSetup: React.FC = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { user, fetchUserProfile, skipProfileSetup } = useAuthStore();

  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [personal, setPersonal] = useState({ fullName: '', email: '', city: '' });
  const [vehicle, setVehicle] = useState({ type: '', number: '' });
  const [documents, setDocuments] = useState<{ dl?: PickedDoc | null; aadhaar?: PickedDoc | null; pan?: PickedDoc | null }>({
    dl: null,
    aadhaar: null,
    pan: null,
  });
  const [bank, setBank] = useState({ accountName: '', accountNumber: '', ifsc: '', upi: '' });

  const [uploadingDocKey, setUploadingDocKey] = useState<'dl' | 'aadhaar' | 'pan' | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);

  const currentStep = steps[currentStepIndex];
  const isLastStep = currentStepIndex === steps.length - 1;

  const handleSkip = useCallback(async () => {
    try {
      await skipProfileSetup();
      navigation.getParent()?.reset({ index: 0, routes: [{ name: 'Main' as never }] });
    } catch (error) {
      console.warn('Skip profile setup failed', error);
      Alert.alert('Unable to skip right now', 'Please try again in a moment.');
    }
  }, [navigation, skipProfileSetup]);

  const pickDocument = async (docKey: 'dl' | 'aadhaar' | 'pan') => {
    setStepError(null);
    const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
    if (result.canceled || !result.assets?.length) {
      return;
    }
    const asset = result.assets[0];
    setDocuments((prev) => ({
      ...prev,
      [docKey]: {
        name: asset.name ?? `${docKey}.pdf`,
        uri: asset.uri,
        mimeType: asset.mimeType,
        size: asset.size,
      },
    }));
  };

  const validateStep = (step: StepKey) => {
    switch (step) {
      case 'personal':
        if (!personal.fullName.trim()) return 'Full name is required.';
        if (!personal.email.trim()) return 'Email address is required.';
        if (!personal.city.trim()) return 'City is required.';
        return null;
      case 'vehicle':
        if (!vehicle.type.trim()) return 'Vehicle type is required.';
        if (!vehicle.number.trim()) return 'Vehicle number is required.';
        return null;
      case 'documents':
        if (!documents.dl || !documents.aadhaar || !documents.pan) {
          return 'Please upload Driving License, Aadhaar, and PAN.';
        }
        return null;
      case 'bank':
        if (!bank.accountName.trim()) return 'Account holder name is required.';
        if (!bank.accountNumber.trim()) return 'Account number is required.';
        if (!bank.ifsc.trim()) return 'IFSC code is required.';
        return null;
      default:
        return null;
    }
  };

  const handleNext = () => {
    const error = validateStep(currentStep.key);
    if (error) {
      setStepError(error);
      return;
    }
    setStepError(null);
    setCurrentStepIndex((prev) => Math.min(prev + 1, steps.length - 1));
  };

  const handlePrevious = () => {
    setStepError(null);
    setCurrentStepIndex((prev) => Math.max(prev - 1, 0));
  };

  const uploadDocumentToSupabase = async (doc: PickedDoc, folder: string) => {
    if (!user?.id) throw new Error('Missing user context. Re-login and try again.');
    setUploadingDocKey(folder as 'dl' | 'aadhaar' | 'pan');
    const response = await fetch(doc.uri);
    const blob = await response.blob();
    const fileExt = doc.name.split('.').pop();
    const filePath = `${user.id}/${folder}-${Date.now()}.${fileExt ?? 'pdf'}`;
    const { data, error } = await supabase.storage
      .from('partner-documents')
      .upload(filePath, blob, {
        contentType: doc.mimeType ?? 'application/octet-stream',
        upsert: true,
      });
    if (error) throw error;
    const { data: signed } = supabase.storage.from('partner-documents').getPublicUrl(data.path);
    return signed.publicUrl;
  };

  const submitProfile = async () => {
    const blockingError = validateStep('bank');
    if (blockingError) {
      setStepError(blockingError);
      setCurrentStepIndex(steps.findIndex((s) => s.key === 'bank'));
      return;
    }
    if (!user?.id || !user.phone) {
      Alert.alert('Session missing', 'Please log out and sign in again to complete your profile.');
      return;
    }

    try {
      setSubmitting(true);
      setStepError(null);

      // Upload documents if not already uploaded in this session
      const uploadedDocs: Record<'dl' | 'aadhaar' | 'pan', string> = {
        dl: documents.dl?.uploadedUrl ?? '',
        aadhaar: documents.aadhaar?.uploadedUrl ?? '',
        pan: documents.pan?.uploadedUrl ?? '',
      } as Record<'dl' | 'aadhaar' | 'pan', string>;

      for (const key of ['dl', 'aadhaar', 'pan'] as const) {
        const doc = documents[key];
        if (!doc) throw new Error('Document missing.');
        if (!doc.uploadedUrl) {
          const publicUrl = await uploadDocumentToSupabase(doc, key);
          uploadedDocs[key] = publicUrl;
          setDocuments((prev) => ({
            ...prev,
            [key]: { ...prev[key], uploadedUrl: publicUrl } as PickedDoc,
          }));
        }
      }

      const partnerPayload = {
        id: user.id,
        name: personal.fullName.trim(),
        phone: user.phone,
        email: personal.email.trim().toLowerCase(),
        city: personal.city.trim(),
        vehicle_type: vehicle.type.trim(),
        vehicle_number: vehicle.number.trim(),
        verification_status: 'pending',
        online_status: false,
      };

      const { error: partnerError } = await supabase.from('delivery_partners').upsert(partnerPayload, { onConflict: 'id' });
      if (partnerError) throw partnerError;

      const documentRows = [
        { partner_id: user.id, type: 'dl', url: uploadedDocs.dl, status: 'pending' },
        { partner_id: user.id, type: 'aadhaar', url: uploadedDocs.aadhaar, status: 'pending' },
        { partner_id: user.id, type: 'pan', url: uploadedDocs.pan, status: 'pending' },
      ];

      const { error: documentsError } = await supabase
        .from('documents')
        .upsert(documentRows, { onConflict: 'partner_id,type' });
      if (documentsError) throw documentsError;

      const bankPayload = {
        partner_id: user.id,
        account_holder_name: bank.accountName.trim(),
        account_number: bank.accountNumber.trim(),
        ifsc: bank.ifsc.trim().toUpperCase(),
        upi: bank.upi.trim() || null,
      };

      const { error: bankError } = await supabase.from('bank_details').upsert(bankPayload, { onConflict: 'partner_id' });
      if (bankError) throw bankError;

      await fetchUserProfile();

      Alert.alert(
        'Submitted for review',
        'We will review your documents within 24 hours. You can explore the dashboard meanwhile, but going online will be enabled after approval.',
        [
          {
            text: 'Go to dashboard',
            onPress: () => navigation.getParent()?.reset({ index: 0, routes: [{ name: 'Main' as never }] }),
          },
        ],
      );
    } catch (error) {
      console.warn('Profile setup failed', error);
      Alert.alert('Submission failed', 'Unable to complete setup. Please check your details and try again.');
    } finally {
      setSubmitting(false);
      setUploadingDocKey(null);
    }
  };

  const renderDocumentItem = (label: string, docKey: 'dl' | 'aadhaar' | 'pan') => {
    const doc = documents[docKey];
    const isUploading = uploadingDocKey === docKey;
    return (
      <View style={styles.documentRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.documentLabel}>{label}</Text>
          {doc ? (
            <Text style={styles.documentName}>{doc.name}</Text>
          ) : (
            <Text style={styles.documentPlaceholder}>No file selected</Text>
          )}
        </View>
        <TouchableOpacity onPress={() => pickDocument(docKey)} style={styles.uploadButton} disabled={isUploading || submitting}>
          {isUploading ? (
            <ActivityIndicator color={theme.palette.background} />
          ) : (
            <Text style={styles.uploadButtonText}>{doc ? 'Replace' : 'Upload'}</Text>
          )}
        </TouchableOpacity>
      </View>
    );
  };

  const renderStepContent = (step: StepKey) => {
    switch (step) {
      case 'personal':
        return (
          <View style={styles.stepBlock}>
            <NeonTextInput
              label="Full Name"
              placeholder="Enter your full name"
              value={personal.fullName}
              onChangeText={(value) => setPersonal((prev) => ({ ...prev, fullName: value }))}
            />
            <NeonTextInput
              label="Email"
              placeholder="name@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              value={personal.email}
              onChangeText={(value) => setPersonal((prev) => ({ ...prev, email: value }))}
            />
            <NeonTextInput
              label="City"
              placeholder="Primary city of operation"
              value={personal.city}
              onChangeText={(value) => setPersonal((prev) => ({ ...prev, city: value }))}
            />
          </View>
        );
      case 'vehicle':
        return (
          <View style={styles.stepBlock}>
            <NeonTextInput
              label="Vehicle Type"
              placeholder="Bike / Scooter / Cycle"
              value={vehicle.type}
              onChangeText={(value) => setVehicle((prev) => ({ ...prev, type: value }))}
            />
            <NeonTextInput
              label="Vehicle Number"
              placeholder="e.g. KA03AB1234"
              autoCapitalize="characters"
              value={vehicle.number}
              onChangeText={(value) => setVehicle((prev) => ({ ...prev, number: value.toUpperCase() }))}
            />
          </View>
        );
      case 'documents':
        return (
          <View style={styles.stepBlock}>
            {renderDocumentItem('Driving License', 'dl')}
            {renderDocumentItem('Aadhaar Card', 'aadhaar')}
            {renderDocumentItem('PAN Card', 'pan')}
            <Text style={styles.documentHint}>Accepted formats: PDF, JPEG, PNG. Ensure details are clearly visible.</Text>
          </View>
        );
      case 'bank':
        return (
          <View style={styles.stepBlock}>
            <NeonTextInput
              label="Account Holder Name"
              placeholder="As per bank records"
              value={bank.accountName}
              onChangeText={(value) => setBank((prev) => ({ ...prev, accountName: value }))}
            />
            <NeonTextInput
              label="Account Number"
              placeholder="Enter account number"
              keyboardType="number-pad"
              value={bank.accountNumber}
              onChangeText={(value) => setBank((prev) => ({ ...prev, accountNumber: value.replace(/[^0-9]/g, '') }))}
            />
            <NeonTextInput
              label="IFSC Code"
              placeholder="e.g. HDFC0001234"
              autoCapitalize="characters"
              value={bank.ifsc}
              onChangeText={(value) => setBank((prev) => ({ ...prev, ifsc: value.toUpperCase() }))}
            />
            <NeonTextInput
              label="UPI ID (Optional)"
              placeholder="name@bank"
              autoCapitalize="none"
              value={bank.upi}
              onChangeText={(value) => setBank((prev) => ({ ...prev, upi: value }))}
            />
          </View>
        );
      case 'review':
        return (
          <View style={styles.stepBlock}>
            <Text style={styles.reviewHeading}>Personal</Text>
            <Text style={styles.reviewItem}>Name: {personal.fullName}</Text>
            <Text style={styles.reviewItem}>Email: {personal.email}</Text>
            <Text style={styles.reviewItem}>City: {personal.city}</Text>

            <Text style={styles.reviewHeading}>Vehicle</Text>
            <Text style={styles.reviewItem}>Type: {vehicle.type}</Text>
            <Text style={styles.reviewItem}>Number: {vehicle.number}</Text>

            <Text style={styles.reviewHeading}>Documents</Text>
            <Text style={styles.reviewItem}>Driving License: {documents.dl?.name ?? 'Not uploaded'}</Text>
            <Text style={styles.reviewItem}>Aadhaar: {documents.aadhaar?.name ?? 'Not uploaded'}</Text>
            <Text style={styles.reviewItem}>PAN: {documents.pan?.name ?? 'Not uploaded'}</Text>

            <Text style={styles.reviewHeading}>Bank</Text>
            <Text style={styles.reviewItem}>Account Holder: {bank.accountName}</Text>
            <Text style={styles.reviewItem}>Account Number: {bank.accountNumber}</Text>
            <Text style={styles.reviewItem}>IFSC: {bank.ifsc}</Text>
            <Text style={styles.reviewItem}>UPI: {bank.upi || 'Not provided'}</Text>

            <Text style={styles.reviewHelper}>Ensure all details are accurate. Incorrect information can delay your approval.</Text>
          </View>
        );
      default:
        return null;
    }
  };

  const disabledAction = submitting || Boolean(uploadingDocKey);

  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: insets.top + theme.spacing.xl }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.skipRow}>
          <TouchableOpacity onPress={handleSkip} style={styles.skipButton}>
            <Text style={styles.skipText}>Skip for now</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.stepHeader}>
          <Text style={styles.stepCounter}>
            Step {currentStepIndex + 1} of {steps.length}
          </Text>
          <Text style={styles.stepTitle}>{currentStep.label}</Text>
          <Text style={styles.stepHelper}>{currentStep.helper}</Text>
        </View>

        <View style={styles.stepIndicatorRow}>
          {steps.map((step, index) => (
            <View key={step.key} style={styles.stepIndicatorWrapper}>
              <View
                style={[
                  styles.stepIndicator,
                  index === currentStepIndex && styles.stepIndicatorActive,
                  index < currentStepIndex && styles.stepIndicatorCompleted,
                ]}
              >
                <Text style={styles.stepIndicatorText}>{index + 1}</Text>
              </View>
              {index < steps.length - 1 ? <View style={styles.stepIndicatorLine} /> : null}
            </View>
          ))}
        </View>

        {renderStepContent(currentStep.key)}

        {stepError ? <Text style={styles.stepError}>{stepError}</Text> : null}
      </ScrollView>

      <View style={[styles.actionRow, { paddingBottom: insets.bottom + theme.spacing.lg }]}
      >
        {currentStepIndex > 0 ? (
          <TouchableOpacity style={styles.secondaryButton} onPress={handlePrevious} disabled={disabledAction}>
            <Text style={styles.secondaryButtonText}>Back</Text>
          </TouchableOpacity>
        ) : (
          <View style={{ flex: 1 }} />
        )}

        <View style={{ width: theme.spacing.md }} />

        {isLastStep ? (
          <PrimaryButton label="Submit for Review" onPress={submitProfile} loading={submitting} disabled={disabledAction} />
        ) : (
          <PrimaryButton label="Next" onPress={handleNext} disabled={disabledAction} />
        )}
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.palette.background,
  },
  scrollContent: {
    paddingHorizontal: theme.spacing.xl,
    paddingBottom: theme.spacing.xxl,
  },
  skipRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: theme.spacing.lg,
  },
  skipButton: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
  },
  skipText: {
    ...theme.typography.body,
    color: theme.palette.textSecondary,
  },
  stepHeader: {
    marginBottom: theme.spacing.xl,
  },
  stepCounter: {
    ...theme.typography.caption,
    color: theme.palette.primaryNeon,
  },
  stepTitle: {
    ...theme.typography.headingLg,
    color: theme.palette.textPrimary,
    marginTop: theme.spacing.xs,
  },
  stepHelper: {
    ...theme.typography.body,
    color: theme.palette.textSecondary,
    marginTop: theme.spacing.sm,
  },
  stepIndicatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.xxl,
  },
  stepIndicatorWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  stepIndicator: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.palette.border,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  stepIndicatorActive: {
    backgroundColor: theme.palette.primary,
    borderColor: theme.palette.primary,
  },
  stepIndicatorCompleted: {
    backgroundColor: theme.palette.primaryNeon,
    borderColor: theme.palette.primaryNeon,
  },
  stepIndicatorText: {
    ...theme.typography.body,
    color: theme.palette.textPrimary,
  },
  stepIndicatorLine: {
    flex: 1,
    height: 1,
    backgroundColor: theme.palette.border,
    marginHorizontal: theme.spacing.sm,
  },
  stepBlock: {
    backgroundColor: theme.palette.surface,
    borderRadius: theme.radii.lg,
    padding: theme.spacing.xl,
    borderWidth: 1,
    borderColor: theme.palette.glassStroke,
    gap: theme.spacing.md,
  },
  stepError: {
    marginTop: theme.spacing.lg,
    ...theme.typography.body,
    color: theme.palette.error,
  },
  documentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: theme.spacing.sm,
  },
  documentLabel: {
    ...theme.typography.body,
    color: theme.palette.textPrimary,
    marginBottom: theme.spacing.xs,
  },
  documentName: {
    ...theme.typography.caption,
    color: theme.palette.primaryNeon,
  },
  documentPlaceholder: {
    ...theme.typography.caption,
    color: theme.palette.muted,
  },
  uploadButton: {
    backgroundColor: theme.palette.primary,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.md,
  },
  uploadButtonText: {
    ...theme.typography.body,
    color: theme.palette.background,
    fontWeight: '600',
  },
  documentHint: {
    ...theme.typography.caption,
    color: theme.palette.textSecondary,
    marginTop: theme.spacing.sm,
  },
  reviewHeading: {
    ...theme.typography.headingMd,
    color: theme.palette.primaryNeon,
    marginTop: theme.spacing.lg,
  },
  reviewItem: {
    ...theme.typography.body,
    color: theme.palette.textPrimary,
    marginTop: theme.spacing.xs,
  },
  reviewHelper: {
    ...theme.typography.caption,
    color: theme.palette.textSecondary,
    marginTop: theme.spacing.lg,
  },
  actionRow: {
    flexDirection: 'row',
    paddingHorizontal: theme.spacing.xl,
    alignItems: 'center',
  },
  secondaryButton: {
    flex: 1,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.palette.primaryNeon,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    ...theme.typography.headingMd,
    color: theme.palette.primaryNeon,
  },
});

export default ProfileSetup;
