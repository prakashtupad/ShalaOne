import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  CheckCircle2,
  AlertCircle,
  Save,
  Printer,
  UserPlus,
  ArrowLeft,
  ArrowRight,
  ShieldCheck,
  FileCheck,
  GraduationCap,
  Users,
  IndianRupee,
  Camera,
  Upload,
  Trash2,
  Loader2,
  Bus,
  CreditCard,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  isValidIndianMobile,
  isValidAadhaar,
  sanitizeDigits,
} from '../../utils/validationHelpers';
import { printStudentAdmissionSummary } from '../../utils/printStudentSummary';
import AdmissionPaymentModal from './AdmissionPaymentModal';
import PrintableFeeReceipt from './PrintableFeeReceipt';
import StudentIdCardModal from './StudentIdCardModal';
import ScrollableSelect from '../common/ScrollableSelect';

const DRAFT_STORAGE_KEY = 'kes_direct_admission_draft_v1';

const CAB_ROUTE_PRESETS = [
  {
    id: 'route1',
    label: 'Route 1: Khanatti – Mallapur – Mudalagi (KA-41-A-7684)',
    cabNumber: 'KA-41-A-7684',
    vehicleName: 'KES School Van 1',
    vehicleImageUrl: '/school-cab.jpg',
    routeName: 'Route 1: Khanatti – Mallapur – Mudalagi',
    pickupTime: '07:45 AM',
    dropTime: '04:15 PM',
  },
  {
    id: 'route2',
    label: 'Route 2: Khanatti – Huligund – Nearby Villages (KA-23-M-7711)',
    cabNumber: 'KA-23-M-7711',
    vehicleName: 'KES School Van 2',
    vehicleImageUrl: '/school-cab.jpg',
    routeName: 'Route 2: Khanatti – Huligund – Nearby Villages',
    pickupTime: '08:00 AM',
    dropTime: '04:20 PM',
  },
];

const DEFAULT_TRANSPORT_DETAILS = {
  optedIn: false,
  cabNumber: 'KA-41-A-7684',
  vehicleName: 'KES School Van 1',
  vehicleImageUrl: '/school-cab.jpg',
  driverName: '',
  driverPhone: '',
  routeName: 'Route 1: Khanatti – Mallapur – Mudalagi',
  pickupPoint: 'Khanatti Main Circle',
  pickupTime: '07:45 AM',
  dropTime: '04:15 PM',
  annualCabFee: '',
  cabFeePaid: 0,
  cabFeeStatus: 'Not_Applicable',
};

function compressImageFile(file, maxSize = 400, quality = 0.85) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read selected image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxSize || height > maxSize) {
          if (width >= height) {
            height = Math.round((height * maxSize) / width);
            width = maxSize;
          } else {
            width = Math.round((width * maxSize) / height);
            height = maxSize;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('Failed to compress image'));
              return;
            }
            resolve({ blob, dataUrl });
          },
          'image/jpeg',
          quality
        );
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

const GRADE_OPTIONS = [
  'Nursery',
  'LKG',
  'UKG',
  'Grade 1',
  'Grade 2',
  'Grade 3',
  'Grade 4',
  'Grade 5',
  'Grade 6',
  'Grade 7',
  'Grade 8',
  'Grade 9',
  'Grade 10',
];

const BLOOD_GROUPS = ['Unknown', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const CATEGORIES = ['General', 'OBC', 'SC', 'ST', 'Cat-1', '2A', '2B', '3A', '3B'];

export const INITIAL_ONBOARDING_FORM = {
  // Institutional Identifiers
  admissionNumber: '',
  rollNumber: '',
  grade: 'Grade 1',
  section: 'N/A',
  academicYear: '2026-2027',
  languageIII: 'Kannada',
  transportRequired: false,
  schoolTransportOptIn: false,
  transportRoute: 'Self / Walk',
  transportDetails: { ...DEFAULT_TRANSPORT_DETAILS },

  // Step 1: Student Demographics & Identification
  studentName: '',
  dateOfBirth: '',
  gender: 'Male',
  nationality: 'Indian',
  religion: 'Hindu',
  caste: '',
  category: 'General',
  motherTongue: 'Kannada',
  bloodGroup: 'Unknown',
  aadhaarNumber: '',
  studentAadhaarNo: '',
  isSpecialChild: false,
  specialChildDetails: '',
  identificationMarks: '',
  heightCm: '',
  weightKg: '',
  medicalAilmentsOrAllergies: '',

  // Step 2: Parent / Guardian Particulars
  father: {
    name: '',
    qualification: '',
    profession: '',
    officeAddress: '',
    mobile: '',
    mobileNumber: '',
    email: '',
    aadhaarNo: '',
  },
  mother: {
    name: '',
    qualification: '',
    profession: '',
    officeAddress: '',
    mobile: '',
    mobileNumber: '',
    email: '',
    aadhaarNo: '',
    annualIncome: '',
  },
  primaryPhone: '',
  residentialAddress: {
    villageOrTown: 'Khanatti',
    taluk: 'Mudalgi',
    district: 'Belagavi',
    pincode: '591312',
  },

  // Step 3: Academic History & State Compliance (STS / PEN / APAAR)
  previousStudy: {
    schoolName: '',
    schoolAddress: '',
    affiliatedBoard: 'State Board (KSEAB)',
    standardStudied: '',
    mediumOfInstruction: 'English',
    stsNumber: '',
    penNumber: '',
    apaarId: '',
  },

  // Step 4: Documents, Enclosures & Declaration
  documents: {
    studentPhotoUrl: '',
    birthCertificateUrl: '',
    studentAadhaarUrl: '',
    parentAadhaarUrl: '',
    previousTcUrl: '',
  },
  enclosuresSubmitted: {
    birthCertificate: true,
    studentAadhaar: true,
    parentAadhaar: true,
    transferCertificate: false,
    casteCertificate: false,
    passportPhotos: true,
  },
  declarationAccepted: true,
  status: 'Active',
};

function mapStudentToForm(st) {
  if (!st) return INITIAL_ONBOARDING_FORM;
  const dobStr = st.dateOfBirth
    ? new Date(st.dateOfBirth).toISOString().split('T')[0]
    : '';
  const fatherMobile =
    st.father?.mobile || st.father?.mobileNumber || st.primaryPhone || '';
  const motherMobile = st.mother?.mobile || st.mother?.mobileNumber || '';

  return {
    ...INITIAL_ONBOARDING_FORM,
    admissionNumber: st.admissionNumber || '',
    rollNumber: st.rollNumber || '',
    grade: st.grade || 'Grade 1',
    section: st.section || 'N/A',
    academicYear: st.academicYear || '2026-2027',
    languageIII: st.languageIII || 'Kannada',
    transportRequired: Boolean(
      st.transportDetails?.optedIn || st.transportRequired || st.schoolTransportOptIn
    ),
    schoolTransportOptIn: Boolean(
      st.transportDetails?.optedIn || st.schoolTransportOptIn || st.transportRequired
    ),
    transportRoute:
      st.transportDetails?.routeName ||
      st.transportRoute ||
      (st.transportDetails?.optedIn || st.transportRequired || st.schoolTransportOptIn
        ? 'Route 1: Khanatti – Mallapur – Mudalagi'
        : 'Self / Walk'),
    transportDetails: {
      ...DEFAULT_TRANSPORT_DETAILS,
      ...(st.transportDetails || {}),
      optedIn: Boolean(
        st.transportDetails?.optedIn || st.transportRequired || st.schoolTransportOptIn
      ),
      annualCabFee:
        st.transportDetails?.annualCabFee !== undefined &&
        st.transportDetails?.annualCabFee !== null &&
        Number(st.transportDetails.annualCabFee) > 0
          ? Number(st.transportDetails.annualCabFee)
          : '',
    },

    studentName: st.studentName || '',
    dateOfBirth: dobStr,
    gender: st.gender || 'Male',
    nationality: st.nationality || 'Indian',
    religion: st.religion || 'Hindu',
    caste: st.caste || '',
    category: st.category || 'General',
    motherTongue: st.motherTongue || 'Kannada',
    bloodGroup: st.bloodGroup || 'Unknown',
    aadhaarNumber: st.aadhaarNumber || st.studentAadhaarNo || '',
    studentAadhaarNo: st.studentAadhaarNo || st.aadhaarNumber || '',
    isSpecialChild: Boolean(st.isSpecialChild),
    specialChildDetails: st.specialChildDetails || '',
    identificationMarks: st.identificationMarks || '',
    heightCm: st.heightCm ?? '',
    weightKg: st.weightKg ?? '',
    medicalAilmentsOrAllergies:
      st.medicalAilmentsOrAllergies || st.medicalAilmentOrAllergy || '',

    father: {
      name: st.father?.name || st.fatherName || '',
      qualification: st.father?.qualification || '',
      profession: st.father?.profession || '',
      officeAddress: st.father?.officeAddress || '',
      mobile: fatherMobile,
      mobileNumber: fatherMobile,
      email: st.father?.email || st.father?.emailId || '',
      aadhaarNo: st.father?.aadhaarNo || '',
    },
    mother: {
      name:
        st.mother?.name && String(st.mother.name) !== 'true'
          ? st.mother.name
          : st.motherName && String(st.motherName) !== 'true'
            ? st.motherName
            : '',
      qualification: st.mother?.qualification || '',
      profession: st.mother?.profession || '',
      officeAddress: st.mother?.officeAddress || '',
      mobile: motherMobile,
      mobileNumber: motherMobile,
      email: st.mother?.email || st.mother?.emailId || '',
      aadhaarNo: st.mother?.aadhaarNo || '',
      annualIncome: st.mother?.annualIncome || '',
    },
    primaryPhone: st.primaryPhone || fatherMobile,
    residentialAddress: {
      villageOrTown:
        st.residentialAddress?.villageOrTown || st.residentialVillage || 'Khanatti',
      taluk: st.residentialAddress?.taluk || 'Mudalgi',
      district: st.residentialAddress?.district || 'Belagavi',
      pincode: st.residentialAddress?.pincode || '591312',
    },
    previousStudy: {
      schoolName: st.previousStudy?.schoolName || '',
      schoolAddress: st.previousStudy?.schoolAddress || '',
      affiliatedBoard:
        st.previousStudy?.affiliatedBoard ||
        st.previousStudy?.schoolAffiliatedTo ||
        'State Board (KSEAB)',
      standardStudied: st.previousStudy?.standardStudied || '',
      mediumOfInstruction: st.previousStudy?.mediumOfInstruction || 'English',
      stsNumber: st.previousStudy?.stsNumber || '',
      penNumber: st.previousStudy?.penNumber || '',
      apaarId: st.previousStudy?.apaarId || '',
    },
    documents: {
      studentPhotoUrl: st.documents?.studentPhotoUrl || '',
      birthCertificateUrl: st.documents?.birthCertificateUrl || '',
      studentAadhaarUrl: st.documents?.studentAadhaarUrl || '',
      parentAadhaarUrl: st.documents?.parentAadhaarUrl || '',
      previousTcUrl: st.documents?.previousTcUrl || '',
    },
    enclosuresSubmitted: {
      birthCertificate: Boolean(st.enclosuresSubmitted?.birthCertificate),
      studentAadhaar: Boolean(st.enclosuresSubmitted?.studentAadhaar),
      parentAadhaar: Boolean(st.enclosuresSubmitted?.parentAadhaar),
      transferCertificate: Boolean(st.enclosuresSubmitted?.transferCertificate),
      casteCertificate: Boolean(st.enclosuresSubmitted?.casteCertificate),
      passportPhotos: Boolean(st.enclosuresSubmitted?.passportPhotos),
    },
    declarationAccepted: st.declarationAccepted !== false,
    status: st.status || 'Active',
  };
}

export default function DirectAdmissionOnboardingModal({
  isOpen = true,
  isModal = true,
  initialStudent = null,
  defaultAcademicYear = '2026-2027',
  onEnrollmentComplete,
  onClose,
  onCancel,
}) {
  const { token } = useAuth();
  const isEditing = Boolean(initialStudent?._id);
  const handleDismiss = onClose || onCancel;

  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState(() =>
    initialStudent
      ? mapStudentToForm(initialStudent)
      : { ...mapStudentToForm(null), academicYear: defaultAcademicYear || '2026-2027' }
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [draftSavedMsg, setDraftSavedMsg] = useState('');
  const [successInfo, setSuccessInfo] = useState(null);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [showIdCardModal, setShowIdCardModal] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoUploadError, setPhotoUploadError] = useState('');
  const photoInputRef = useRef(null);

  // Step 4 Inline Fee & Payment States
  const [step4ResetFee, setStep4ResetFee] = useState(false);
  const [step4TotalFee, setStep4TotalFee] = useState(10000);
  const [step4PayingNow, setStep4PayingNow] = useState(5000);
  const [step4ClearFullPayment, setStep4ClearFullPayment] = useState(false);
  const [step4PaymentMethod, setStep4PaymentMethod] = useState('Cash');
  const [step4TransactionId, setStep4TransactionId] = useState('');

  // Keep Step 4 Total Applicable Fee automatically equal to Base Tuition (10000) + Cab Fee when opted in
  const currentFormCabFee = formData.transportDetails?.optedIn
    ? Math.max(0, Number(formData.transportDetails?.annualCabFee) || 0)
    : 0;

  useEffect(() => {
    const baseTuition = isEditing
      ? Number(initialStudent?.feeDetails?.tuitionFeeAmount) ||
        Math.max(
          0,
          Number(initialStudent?.feeDetails?.admissionFeeAmount || 10000) -
            Number(initialStudent?.feeDetails?.cabFeeAmount || 0)
        ) ||
        10000
      : 10000;
    const combinedTotal = baseTuition + currentFormCabFee;
    setStep4TotalFee(combinedTotal);
    if (!isEditing) {
      setStep4PayingNow(step4ClearFullPayment ? combinedTotal : Math.round(combinedTotal / 2));
    }
  }, [currentFormCabFee, isEditing, initialStudent, step4ClearFullPayment]);

  useEffect(() => {
    if (initialStudent) {
      setFormData(mapStudentToForm(initialStudent));
      setStep(1);
      setSuccessInfo(null);
      setErrorMessage('');
      setStep4ResetFee(false);

      const prevPaid = Number(initialStudent.feeDetails?.amountPaid || 0);
      const rawTotal = Number(initialStudent.feeDetails?.admissionFeeAmount || 0);
      const resolvedTotal =
        prevPaid === 0 ? (rawTotal > 500 ? rawTotal : 10000) : Math.max(rawTotal, prevPaid);
      const remBalance = Math.max(0, resolvedTotal - prevPaid);

      setStep4TotalFee(resolvedTotal);
      if (prevPaid === 0) {
        setStep4PayingNow(Math.round(resolvedTotal / 2));
        setStep4ClearFullPayment(false);
      } else if (remBalance > 0) {
        setStep4PayingNow(0);
        setStep4ClearFullPayment(false);
      } else {
        setStep4PayingNow(0);
        setStep4ClearFullPayment(true);
      }
      setStep4PaymentMethod(
        initialStudent.feeDetails?.paymentMethod &&
          initialStudent.feeDetails.paymentMethod !== 'Not_Applicable'
          ? initialStudent.feeDetails.paymentMethod
          : 'Cash'
      );
      setStep4TransactionId('');
    } else {
      const savedDraft = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (savedDraft) {
        try {
          setFormData({ ...INITIAL_ONBOARDING_FORM, ...JSON.parse(savedDraft) });
        } catch {
          setFormData(INITIAL_ONBOARDING_FORM);
        }
      } else {
        setFormData(INITIAL_ONBOARDING_FORM);
      }
      setStep(1);
      setSuccessInfo(null);
      setErrorMessage('');
      setStep4ResetFee(false);
      setStep4TotalFee(10000);
      setStep4PayingNow(5000);
      setStep4ClearFullPayment(false);
      setStep4PaymentMethod('Cash');
      setStep4TransactionId('');
    }
  }, [initialStudent, isOpen]);

  if (!isOpen) return null;

  const updateRoot = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    setErrorMessage('');
  };

  const updateNested = (parent, field, value) => {
    setFormData((prev) => ({
      ...prev,
      [parent]: { ...prev[parent], [field]: value },
    }));
    setErrorMessage('');
  };

  const handleStudentPhotoChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isImageFile =
      (file.type && file.type.startsWith('image/')) ||
      /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif|jfif|tiff?)$/i.test(file.name || '');

    if (!isImageFile) {
      setPhotoUploadError('Please select a valid image file (JPG, PNG, WebP, HEIC, etc.).');
      e.target.value = '';
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      setPhotoUploadError('Selected image is too large (max 15MB before compression).');
      e.target.value = '';
      return;
    }

    setUploadingPhoto(true);
    setPhotoUploadError('');

    try {
      let uploadBlob = file;
      let fallbackDataUrl = '';
      let uploadFileName = file.name || 'student-photo.jpg';

      try {
        const compressed = await compressImageFile(file, 400, 0.85);
        if (compressed?.blob) {
          uploadBlob = compressed.blob;
          fallbackDataUrl = compressed.dataUrl || '';
          uploadFileName = (file.name || 'student-photo.jpg').replace(/\.[^/.]+$/, '') + '.jpg';
        }
      } catch {
        // Fallback: upload original image file directly so server-side Sharp converts it to WebP
      }

      const uploadBody = new FormData();
      uploadBody.append('photo', uploadBlob, uploadFileName);

      const res = await fetch('/api/v1/upload/student-photo', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: uploadBody,
      });

      const data = await res.json().catch(() => ({}));
      const uploadedUrl = data.photoUrl || data.url || '';
      if (res.ok && data.success && uploadedUrl && !uploadedUrl.startsWith('/uploads/')) {
        updateNested('documents', 'studentPhotoUrl', uploadedUrl);
      } else if (fallbackDataUrl) {
        // Fallback to compressed DataURL so photo still saves and displays cleanly everywhere
        updateNested('documents', 'studentPhotoUrl', fallbackDataUrl);
      } else if (uploadedUrl) {
        updateNested('documents', 'studentPhotoUrl', uploadedUrl);
      } else {
        throw new Error(data.message || data.error || 'Could not upload student photo.');
      }
    } catch (err) {
      setPhotoUploadError(err.message || 'Could not process student photo.');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleRemoveStudentPhoto = () => {
    updateNested('documents', 'studentPhotoUrl', '');
    setPhotoUploadError('');
    if (photoInputRef.current) {
      photoInputRef.current.value = '';
    }
  };

  const handleSaveDraft = () => {
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(formData));
      setDraftSavedMsg('Draft saved locally!');
      setTimeout(() => setDraftSavedMsg(''), 3000);
    } catch {
      // ignore storage errors
    }
  };

  const validateStep = (targetStep = step) => {
    if (targetStep === 1) {
      if (!formData.studentName.trim()) {
        setErrorMessage('Please enter Student Full Name (As per Aadhaar).');
        return false;
      }
      if (!formData.dateOfBirth) {
        setErrorMessage('Please select the Student Date of Birth.');
        return false;
      }
      if (!formData.grade) {
        setErrorMessage('Please select Class / Grade.');
        return false;
      }
      if (formData.aadhaarNumber && !isValidAadhaar(formData.aadhaarNumber)) {
        setErrorMessage('Student Aadhaar Number must be 12 digits.');
        return false;
      }
    }

    if (targetStep === 2) {
      if (!formData.father.name.trim()) {
        setErrorMessage("Please enter Father's / Primary Guardian's Name.");
        return false;
      }
      const phone = formData.father.mobile || formData.primaryPhone;
      if (!isValidIndianMobile(phone)) {
        setErrorMessage(
          "Please enter a valid 10-digit Indian mobile number for Father's / WhatsApp contact."
        );
        return false;
      }
      if (!formData.mother.name.trim()) {
        setErrorMessage("Please enter Mother's Name.");
        return false;
      }
      if (formData.mother.mobile && !isValidIndianMobile(formData.mother.mobile)) {
        setErrorMessage("Mother's mobile number must be a valid 10-digit number.");
        return false;
      }
      if (!formData.residentialAddress.villageOrTown.trim()) {
        setErrorMessage('Please enter the Residential Village / Town.');
        return false;
      }
    }

    if (targetStep === 4) {
      if (!formData.declarationAccepted) {
        setErrorMessage('Please accept the parent/guardian admission declaration.');
        return false;
      }
    }

    setErrorMessage('');
    return true;
  };

  const handleNextStep = () => {
    if (validateStep(step)) {
      setStep((prev) => Math.min(prev + 1, 4));
    }
  };

  const handleJumpToStep = (target) => {
    if (target < step) {
      setErrorMessage('');
      setStep(target);
      return;
    }
    if (validateStep(step)) {
      setStep(target);
    }
  };

  const rawExistingPaid = isEditing ? Number(initialStudent?.feeDetails?.amountPaid || 0) : 0;
  const existingPaidInForm = step4ResetFee ? 0 : rawExistingPaid;
  const numericStep4TotalFee = Math.max(0, Number(step4TotalFee) || 0);
  const numericStep4PayingNow = Math.max(0, Number(step4PayingNow) || 0);
  const step4MaxPayable = Math.max(0, numericStep4TotalFee - existingPaidInForm);
  const step4CumulativePaid = existingPaidInForm + numericStep4PayingNow;
  const step4BalanceAfter = Math.max(0, numericStep4TotalFee - step4CumulativePaid);

  const handleStep4TotalFeeChange = (val) => {
    setStep4TotalFee(val);
    setErrorMessage('');
    const numTotal = Number(val);
    if (Number.isNaN(numTotal) || numTotal <= 0) {
      setStep4PayingNow(0);
      return;
    }
    if (existingPaidInForm > 0) {
      const rem = Math.max(0, numTotal - existingPaidInForm);
      if (step4ClearFullPayment) {
        setStep4PayingNow(rem);
      }
    } else {
      if (step4ClearFullPayment) {
        setStep4PayingNow(numTotal);
      } else {
        setStep4PayingNow(Math.round(numTotal / 2));
      }
    }
  };

  const handleStep4PayingNowChange = (val) => {
    setStep4PayingNow(val);
    setErrorMessage('');
    const numPay = Number(val);
    if (!Number.isNaN(numPay)) {
      const targetFull = Math.max(0, numericStep4TotalFee - existingPaidInForm);
      setStep4ClearFullPayment(numPay >= targetFull && targetFull > 0);
    }
  };

  const handleStep4ToggleClearFull = (checked) => {
    setStep4ClearFullPayment(checked);
    setErrorMessage('');
    const targetFull = Math.max(0, numericStep4TotalFee - existingPaidInForm);
    if (checked) {
      setStep4PayingNow(targetFull);
    } else {
      setStep4PayingNow(
        existingPaidInForm > 0 ? 0 : Math.round(numericStep4TotalFee / 2)
      );
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateStep(1) || !validateStep(2) || !validateStep(4)) {
      return;
    }

    if (existingPaidInForm + numericStep4PayingNow > numericStep4TotalFee) {
      setErrorMessage(
        `Remaining Paying Now (₹${numericStep4PayingNow}) cannot exceed the payable balance (₹${step4MaxPayable}).`
      );
      return;
    }

    setSubmitting(true);
    setErrorMessage('');

    const fatherMobile = sanitizeDigits(
      formData.father.mobile || formData.primaryPhone,
      10
    );

    const cabOptedIn = Boolean(formData.transportDetails?.optedIn);
    const resolvedTransportRoute = cabOptedIn
      ? (formData.transportDetails?.routeName || 'Route 1: Khanatti – Mallapur – Mudalagi').trim()
      : 'Self / Walk';

    const payload = {
      ...formData,
      studentAadhaarNo: formData.aadhaarNumber,
      transportRequired: cabOptedIn,
      schoolTransportOptIn: cabOptedIn,
      transportRoute: resolvedTransportRoute,
      transportDetails: {
        ...formData.transportDetails,
        optedIn: cabOptedIn,
        routeName: cabOptedIn ? resolvedTransportRoute : '',
        annualCabFee: cabOptedIn
          ? Math.max(0, Number(formData.transportDetails?.annualCabFee) || 0)
          : 0,
      },
      fatherName: formData.father.name.trim(),
      motherName: formData.mother.name.trim(),
      primaryPhone: fatherMobile,
      whatsappNumber: fatherMobile,
      residentialVillage: formData.residentialAddress.villageOrTown.trim(),
      father: {
        ...formData.father,
        mobile: fatherMobile,
        mobileNumber: fatherMobile,
        emailId: formData.father.email,
      },
      mother: {
        ...formData.mother,
        mobileNumber: formData.mother.mobile,
        emailId: formData.mother.email,
      },
    };

    try {
      const url = isEditing
        ? `/api/v1/students/${initialStudent._id}`
        : '/api/v1/students/onboard';
      const method = isEditing ? 'PATCH' : 'POST';

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok || data.success === false) {
        throw new Error(data.error || data.message || 'Failed to save student record');
      }

      if (!isEditing) {
        localStorage.removeItem(DRAFT_STORAGE_KEY);
      }

      let enrolledStudent = data.student || data.data;

      // Record fee payment immediately if admin entered/confirmed payment inside Step 4
      if (numericStep4PayingNow > 0 && enrolledStudent?._id) {
        try {
          const feeRes = await fetch('/api/v1/payments/record-fee', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              studentId: enrolledStudent._id,
              currentPaymentAmount: numericStep4PayingNow,
              amountPaid: step4CumulativePaid,
              admissionFeeAmount: numericStep4TotalFee,
              tuitionFeeAmount: Math.max(0, numericStep4TotalFee - currentFormCabFee),
              annualCabFee: currentFormCabFee,
              isRemainingPayment: existingPaidInForm > 0,
              paymentMethod: step4PaymentMethod,
              transactionId:
                step4TransactionId.trim() ||
                (step4PaymentMethod === 'Cash'
                  ? `CASH-${Date.now().toString().slice(-6)}`
                  : `UPI-${Date.now().toString().slice(-8)}`),
              remarks:
                existingPaidInForm > 0
                  ? 'Remaining Fee Payment recorded during profile update'
                  : 'Admission Fee recorded during registration',
            }),
          });
          const feeData = await feeRes.json();
          if (feeRes.ok && feeData.success && feeData.student) {
            enrolledStudent = feeData.student;
          }
        } catch (feeErr) {
          console.error('Inline fee recording error:', feeErr);
        }
      }

      setSuccessInfo(enrolledStudent);

      // Only auto-open AdmissionPaymentModal if no payment has been recorded yet
      if (Number(enrolledStudent?.feeDetails?.amountPaid || 0) === 0) {
        setShowPaymentModal(true);
      }

      if (onEnrollmentComplete) {
        onEnrollmentComplete(enrolledStudent);
      }
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handlePrintAdmissionSummary = () => {
    if (!successInfo) return;
    printStudentAdmissionSummary(successInfo);
  };

  const wizardContent = successInfo ? (
    <div className="relative bg-white rounded-2xl p-6 sm:p-8 border border-emerald-200 shadow-xl text-center max-w-2xl mx-auto my-4">
      {handleDismiss && (
        <button
          type="button"
          onClick={handleDismiss}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-brand-navy hover:bg-slate-100 transition cursor-pointer"
          aria-label="Close confirmation dialog"
          title="Close"
        >
          <X className="w-5 h-5" />
        </button>
      )}
      <div className="w-14 h-14 bg-emerald-100 text-emerald-700 rounded-full flex items-center justify-center mx-auto mb-3">
        <CheckCircle2 className="w-8 h-8" />
      </div>
      <span className="inline-block px-2.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold uppercase tracking-wider mb-1">
        {isEditing ? 'Record Updated' : 'Pathway 2 Enrollment Confirmed'}
      </span>
      <h3 className="text-xl sm:text-2xl font-serif font-bold text-brand-navy">
        {isEditing
          ? 'Student Profile Updated Successfully!'
          : 'Admission Confirmed & Student Enrolled!'}
      </h3>
      <p className="text-xs sm:text-sm text-slate-600 mt-1">
        The student is active in the Student Directory and ready for 1-Click WhatsApp Homework Broadcasts.
      </p>

      <div className="my-5 p-4 bg-slate-50 border border-slate-200 rounded-xl text-left grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs sm:text-sm">
        <div>
          <span className="text-slate-500 block text-[11px]">Admission Number</span>
          <span className="font-mono font-bold text-brand-navy bg-brand-goldSoft px-2 py-0.5 rounded border border-brand-gold/40 inline-block mt-0.5">
            {successInfo.admissionNumber}
          </span>
        </div>
        <div>
          <span className="text-slate-500 block text-[11px]">Student Full Name</span>
          <strong className="text-brand-navy">{successInfo.studentName}</strong>
        </div>
        <div>
          <span className="text-slate-500 block text-[11px]">Class &amp; Section</span>
          <strong className="text-slate-800">
            {successInfo.grade} • Section {successInfo.section || 'A'}
          </strong>
        </div>
        <div>
          <span className="text-slate-500 block text-[11px]">Father &amp; WhatsApp Contact</span>
          <strong className="text-slate-800">
            {successInfo.father?.name || successInfo.fatherName} (+91 {successInfo.primaryPhone})
          </strong>
        </div>
        <div>
          <span className="text-slate-500 block text-[11px]">Karnataka STS / PEN / APAAR</span>
          <span className="font-mono text-xs text-slate-700">
            STS: {successInfo.previousStudy?.stsNumber || '—'} | PEN:{' '}
            {successInfo.previousStudy?.penNumber || '—'}
          </span>
        </div>
        <div>
          <span className="text-slate-500 block text-[11px]">Village / Town</span>
          <strong className="text-slate-800">
            {successInfo.residentialAddress?.villageOrTown ||
              successInfo.residentialVillage ||
              'Khanatti'}
          </strong>
        </div>
      </div>

      <div className="flex flex-wrap justify-center gap-2.5">
        {Number(successInfo.feeDetails?.amountPaid || 0) > 0 && (
          <button
            type="button"
            onClick={() => setShowReceiptModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold rounded-xl shadow-sm transition cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>
              Print Official Receipt ({successInfo.feeDetails?.receiptNumber || 'Receipt'})
            </span>
          </button>
        )}

        {successInfo.feeDetails?.paymentStatus !== 'Paid' && (
          <button
            type="button"
            onClick={() => setShowPaymentModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-brand-navyDark text-xs sm:text-sm font-bold rounded-xl shadow-sm transition cursor-pointer"
          >
            <IndianRupee className="w-4 h-4" />
            <span>
              {Number(successInfo.feeDetails?.amountPaid || 0) > 0
                ? `Pay Remaining Fee (₹${Number(
                    successInfo.feeDetails?.balanceDue || 0
                  ).toLocaleString('en-IN')})`
                : 'Collect Admission Fee & Issue Receipt'}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setShowIdCardModal(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#1A365D] hover:bg-brand-navyDark text-white text-xs sm:text-sm font-bold rounded-xl shadow-sm border border-[#D97706]/50 transition cursor-pointer"
        >
          <CreditCard className="w-4 h-4 text-[#D97706]" />
          <span>Digital ID Card</span>
        </button>

        <button
          type="button"
          onClick={handlePrintAdmissionSummary}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-brand-gold hover:bg-brand-goldLight text-brand-navyDark text-xs sm:text-sm font-bold rounded-xl shadow-sm transition cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          <span>Print Admission Summary</span>
        </button>

        {!isEditing && (
          <button
            type="button"
            onClick={() => {
              setSuccessInfo(null);
              setFormData(INITIAL_ONBOARDING_FORM);
              setStep(1);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-brand-navy hover:bg-brand-navyDark text-white text-xs sm:text-sm font-bold rounded-xl transition"
          >
            <UserPlus className="w-4 h-4 text-brand-gold" />
            <span>+ Enroll Another Student</span>
          </button>
        )}

        {handleDismiss && (
          <button
            type="button"
            onClick={handleDismiss}
            className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-bold rounded-xl border border-slate-300 transition"
          >
            Return to Student Directory
          </button>
        )}
      </div>
    </div>
  ) : (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden max-w-4xl w-full mx-auto my-2">
      {/* Wizard Top Header */}
      <div className="bg-brand-navy text-white px-4 sm:px-6 py-4 flex items-center justify-between gap-3 border-b border-brand-gold/40">
        <div className="min-w-0">
          <span className="text-brand-gold text-[10px] font-bold uppercase tracking-widest block">
            Pathway 2 • Direct Walk-In Student Onboarding
          </span>
          <h2 className="text-base sm:text-lg font-serif font-bold truncate">
            {isEditing
              ? `Edit Student Profile: ${formData.studentName}`
              : 'Direct Walk-In Admission & Statutory Onboarding'}
          </h2>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          {!isEditing && (
            <button
              type="button"
              onClick={handleSaveDraft}
              className="inline-flex items-center gap-1 text-[11px] font-bold bg-white/10 hover:bg-white/20 px-2.5 py-1.5 rounded-lg border border-white/20 transition"
              title="Save form draft locally"
            >
              <Save className="w-3.5 h-3.5 text-brand-gold" />
              <span className="hidden sm:inline">Save Draft</span>
            </button>
          )}
          {handleDismiss && (
            <button
              type="button"
              onClick={handleDismiss}
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition"
              aria-label="Close onboarding wizard"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Step Indicator Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 bg-slate-100 border-b border-slate-200 text-xs font-bold">
        {[
          { num: 1, short: '1. Demographics', full: '1. Student Demographics', icon: GraduationCap },
          { num: 2, short: '2. Parents', full: '2. Parent Particulars', icon: Users },
          { num: 3, short: '3. STS / Academic', full: '3. Academic & State IDs', icon: ShieldCheck },
          { num: 4, short: '4. Docs & Submit', full: '4. Documents & Submit', icon: FileCheck },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = step === tab.num;
          const completed = step > tab.num;
          return (
            <button
              key={tab.num}
              type="button"
              onClick={() => handleJumpToStep(tab.num)}
              className={`py-2.5 px-2 border-b-2 flex items-center justify-center gap-1.5 transition ${
                active
                  ? 'border-brand-gold text-brand-navy bg-white'
                  : completed
                  ? 'border-emerald-500 text-emerald-700 bg-emerald-50/40'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5 flex-shrink-0" />
              <span className="sm:hidden">{tab.short}</span>
              <span className="hidden sm:inline">{tab.full}</span>
            </button>
          );
        })}
      </div>

      {/* Feedback / Validation Banner */}
      {(errorMessage || draftSavedMsg) && (
        <div className="px-4 sm:px-6 pt-4">
          {errorMessage && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-300 text-red-800 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}
          {draftSavedMsg && (
            <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              <span>{draftSavedMsg}</span>
            </div>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-5 max-h-[75vh] overflow-y-auto">
        {/* STEP 1: STUDENT DEMOGRAPHICS & IDENTIFICATION */}
        {step === 1 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <h3 className="text-sm sm:text-base font-serif font-bold text-brand-navy">
                Step 1: Student Demographics &amp; Identification
              </h3>
              <span className="text-[11px] text-slate-500">* Required fields</span>
            </div>

            {/* Student Passport Photo Upload Box */}
            <div className="p-3.5 sm:p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 flex flex-col sm:flex-row items-center sm:items-start gap-4">
              <div className="relative flex-shrink-0">
                {formData.documents?.studentPhotoUrl ? (
                  <img
                    src={formData.documents.studentPhotoUrl}
                    alt={formData.studentName || 'Student Passport Preview'}
                    className="w-24 h-28 rounded-xl border-2 border-[#D97706] object-cover shadow-sm bg-white"
                  />
                ) : (
                  <div className="w-24 h-28 rounded-xl border-2 border-dashed border-[#1A365D]/30 bg-white flex flex-col items-center justify-center text-[#1A365D]/60 shadow-xs">
                    <Camera className="w-6 h-6 text-[#D97706] mb-1" />
                    <span className="text-[10px] font-bold uppercase tracking-wider text-center px-1 leading-tight">
                      Passport Photo
                    </span>
                  </div>
                )}
                {uploadingPhoto && (
                  <div className="absolute inset-0 rounded-xl bg-slate-900/55 flex items-center justify-center">
                    <Loader2 className="w-6 h-6 text-white animate-spin" />
                  </div>
                )}
              </div>

              <div className="flex-1 text-center sm:text-left space-y-2 min-w-0">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#D97706] block">
                    Digital ID Card &amp; Parent Portal Photo
                  </span>
                  <h4 className="text-xs sm:text-sm font-bold text-[#1A365D]">
                    Student Passport Photo (Optional — Recommended)
                  </h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Accepts any image (JPG, PNG, WebP, HEIC, etc.). Automatically optimized to WebP and displayed on the Directory, Digital Student ID Card, and Parent Portal.
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleStudentPhotoChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingPhoto}
                    onClick={() => photoInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1A365D] hover:bg-brand-navyDark disabled:opacity-60 text-white text-xs font-bold shadow-xs transition cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#D97706]" />
                    <span>
                      {uploadingPhoto
                        ? 'Uploading...'
                        : formData.documents?.studentPhotoUrl
                          ? 'Change Photo'
                          : 'Upload Passport Photo'}
                    </span>
                  </button>

                  {formData.documents?.studentPhotoUrl && (
                    <button
                      type="button"
                      disabled={uploadingPhoto}
                      onClick={handleRemoveStudentPhoto}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold transition cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>

                {photoUploadError && (
                  <p className="text-[11px] font-semibold text-red-600">{photoUploadError}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Academic Year (ಶೈಕ್ಷಣಿಕ ವರ್ಷ) *
                </label>
                <ScrollableSelect
                  aria-label="Academic Year"
                  value={formData.academicYear || '2026-2027'}
                  onChange={(e) => updateRoot('academicYear', e.target.value)}
                  options={[
                    { value: '2026-2027', label: '2026-2027 (Current)' },
                    { value: '2027-2028', label: '2027-2028 (Next / Advance)' },
                    { value: '2025-2026', label: '2025-2026' },
                  ]}
                  className="w-full text-xs sm:text-sm p-2 rounded-lg border border-emerald-300 bg-emerald-50/40 font-semibold text-brand-navy focus:border-brand-navy"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Class / Grade *
                </label>
                <ScrollableSelect
                  aria-label="Class / Grade"
                  value={formData.grade}
                  onChange={(e) => updateRoot('grade', e.target.value)}
                  options={GRADE_OPTIONS.map((g) => ({ value: g, label: g }))}
                  className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300 bg-white focus:border-brand-navy"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Section
                </label>
                <select
                  value={formData.section}
                  onChange={(e) => updateRoot('section', e.target.value)}
                  className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300 bg-white focus:border-brand-navy"
                >
                  <option value="N/A">N/A (Not Applicable)</option>
                  <option value="A">Section A</option>
                  <option value="B">Section B</option>
                  <option value="C">Section C</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Admission No
                </label>
                <input
                  type="text"
                  placeholder="Auto if blank"
                  value={formData.admissionNumber}
                  onChange={(e) => updateRoot('admissionNumber', e.target.value.toUpperCase())}
                  className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300 uppercase font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Roll No
                </label>
                <input
                  type="text"
                  placeholder="e.g. 01"
                  value={formData.rollNumber}
                  onChange={(e) => updateRoot('rollNumber', e.target.value)}
                  className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Student Full Name (As per Aadhaar) *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Basavaraj Ramesh Patil"
                  value={formData.studentName}
                  onChange={(e) => updateRoot('studentName', e.target.value)}
                  className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Date of Birth *
                </label>
                <input
                  type="date"
                  required
                  value={formData.dateOfBirth}
                  onChange={(e) => updateRoot('dateOfBirth', e.target.value)}
                  className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Gender *
                </label>
                <select
                  value={formData.gender}
                  onChange={(e) => updateRoot('gender', e.target.value)}
                  className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Student Aadhaar (12 Digits)
                </label>
                <input
                  type="text"
                  maxLength={12}
                  placeholder="12-digit UID"
                  value={formData.aadhaarNumber}
                  onChange={(e) =>
                    updateRoot('aadhaarNumber', sanitizeDigits(e.target.value, 12))
                  }
                  className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300 font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Blood Group
                </label>
                <select
                  value={formData.bloodGroup}
                  onChange={(e) => updateRoot('bloodGroup', e.target.value)}
                  className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300 bg-white"
                >
                  {BLOOD_GROUPS.map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Category
                </label>
                <select
                  value={formData.category}
                  onChange={(e) => updateRoot('category', e.target.value)}
                  className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300 bg-white"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Religion
                </label>
                <input
                  type="text"
                  value={formData.religion}
                  onChange={(e) => updateRoot('religion', e.target.value)}
                  className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Caste
                </label>
                <input
                  type="text"
                  placeholder="e.g. Lingayat"
                  value={formData.caste}
                  onChange={(e) => updateRoot('caste', e.target.value)}
                  className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Mother Tongue
                </label>
                <input
                  type="text"
                  value={formData.motherTongue}
                  onChange={(e) => updateRoot('motherTongue', e.target.value)}
                  className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Special Child (CWSN)?
                </label>
                <select
                  value={formData.isSpecialChild ? 'Yes' : 'No'}
                  onChange={(e) => updateRoot('isSpecialChild', e.target.value === 'Yes')}
                  className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="No">No</option>
                  <option value="Yes">Yes</option>
                </select>
              </div>
            </div>

            {/* Physical & Medical Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Height (cm)
                </label>
                <input
                  type="number"
                  placeholder="e.g. 112"
                  value={formData.heightCm}
                  onChange={(e) => updateRoot('heightCm', e.target.value)}
                  className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Weight (kg)
                </label>
                <input
                  type="number"
                  placeholder="e.g. 19"
                  value={formData.weightKg}
                  onChange={(e) => updateRoot('weightKg', e.target.value)}
                  className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Identification Marks
                </label>
                <input
                  type="text"
                  placeholder="Mole on right hand..."
                  value={formData.identificationMarks}
                  onChange={(e) => updateRoot('identificationMarks', e.target.value)}
                  className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Medical / Allergies
                </label>
                <input
                  type="text"
                  placeholder="None"
                  value={formData.medicalAilmentsOrAllergies}
                  onChange={(e) => updateRoot('medicalAilmentsOrAllergies', e.target.value)}
                  className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300"
                />
              </div>
            </div>

            {/* School Cab / Van Facility Opt-In Section */}
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-[#1A365D] text-[#D97706] flex items-center justify-center flex-shrink-0">
                    <Bus className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs sm:text-sm font-bold text-[#1A365D]">
                      School Cab / Van Facility Opt-In
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      Visible only in Student &amp; Parent Portal when opted in (distance-based Annual Cab Fee)
                    </p>
                  </div>
                </div>

                <div className="inline-flex rounded-lg bg-slate-200/80 p-0.5 border border-slate-300">
                  <button
                    type="button"
                    onClick={() => {
                      updateNested('transportDetails', 'optedIn', false);
                      updateRoot('transportRequired', false);
                      updateRoot('schoolTransportOptIn', false);
                      updateRoot('transportRoute', 'Self / Walk');
                    }}
                    className={`px-3 py-1 rounded-md text-xs font-bold transition cursor-pointer ${
                      !formData.transportDetails?.optedIn
                        ? 'bg-[#1A365D] text-white shadow-xs'
                        : 'text-slate-600 hover:text-[#1A365D]'
                    }`}
                  >
                    No (Self / Walk)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      updateNested('transportDetails', 'optedIn', true);
                      updateRoot('transportRequired', true);
                      updateRoot('schoolTransportOptIn', true);
                      updateRoot(
                        'transportRoute',
                        formData.transportDetails?.routeName ||
                          'Route 1: Khanatti – Mallapur – Mudalagi'
                      );
                    }}
                    className={`px-3 py-1 rounded-md text-xs font-bold transition cursor-pointer ${
                      formData.transportDetails?.optedIn
                        ? 'bg-[#D97706] text-white shadow-xs'
                        : 'text-slate-600 hover:text-[#1A365D]'
                    }`}
                  >
                    Yes (Opt-In)
                  </button>
                </div>
              </div>

              {formData.transportDetails?.optedIn && (
                <div className="space-y-3 pt-2 border-t border-slate-200">
                  {/* Distance-based Cab Fee Notice Pill */}
                  <div className="p-2.5 rounded-lg bg-amber-50 border border-[#D97706]/40 text-amber-950 text-xs font-semibold flex items-center gap-2">
                    <IndianRupee className="w-4 h-4 text-[#D97706] flex-shrink-0" />
                    <span>
                      Note: Enter the student&apos;s distance-based Annual Cab Fee below. This amount will be added to the student&apos;s Fee Ledger as Pending Due.
                    </span>
                  </div>

                  {/* Route Preset + Cab Photo Thumbnail */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold uppercase text-[#1A365D] mb-1">
                        Cab / Route Preset
                      </label>
                      <select
                        value={
                          CAB_ROUTE_PRESETS.find(
                            (p) =>
                              p.cabNumber === formData.transportDetails?.cabNumber &&
                              p.routeName === formData.transportDetails?.routeName
                          )?.id || 'custom'
                        }
                        onChange={(e) => {
                          const preset = CAB_ROUTE_PRESETS.find((p) => p.id === e.target.value);
                          if (preset) {
                            setFormData((prev) => ({
                              ...prev,
                              transportRoute: preset.routeName,
                              transportDetails: {
                                ...prev.transportDetails,
                                optedIn: true,
                                cabNumber: preset.cabNumber,
                                vehicleName: preset.vehicleName,
                                vehicleImageUrl: preset.vehicleImageUrl,
                                routeName: preset.routeName,
                                pickupTime: preset.pickupTime,
                                dropTime: preset.dropTime,
                              },
                            }));
                          }
                        }}
                        className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300 bg-white focus:border-[#1A365D]"
                      >
                        {CAB_ROUTE_PRESETS.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.label}
                          </option>
                        ))}
                        <option value="custom">Custom Cab / Route</option>
                      </select>
                    </div>

                    <div className="flex items-center gap-2.5 p-2 rounded-lg bg-white border border-slate-200">
                      <img
                        src={formData.transportDetails?.vehicleImageUrl || '/school-cab.jpg'}
                        alt="School Van Preview"
                        className="w-12 h-10 rounded-md object-cover border border-[#D97706]/50 flex-shrink-0 bg-amber-50"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                      />
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold uppercase text-[#D97706] truncate">
                          {formData.transportDetails?.vehicleName || 'KES School Van'}
                        </div>
                        <div className="font-mono font-bold text-xs text-[#1A365D] truncate">
                          {formData.transportDetails?.cabNumber || 'KA-41-A-7684'}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Cab Number, Vehicle Name, Cab Photo URL */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                        Vehicle / Cab Number
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. KA-41-A-7684"
                        value={formData.transportDetails?.cabNumber || ''}
                        onChange={(e) =>
                          updateNested(
                            'transportDetails',
                            'cabNumber',
                            e.target.value.toUpperCase()
                          )
                        }
                        className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300 bg-white font-mono uppercase"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                        Vehicle Name
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. KES School Van 1"
                        value={formData.transportDetails?.vehicleName || ''}
                        onChange={(e) =>
                          updateNested('transportDetails', 'vehicleName', e.target.value)
                        }
                        className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300 bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                        Annual Cab Fee (₹)
                      </label>
                      <input
                        type="number"
                        min={0}
                        placeholder="Enter cab fee e.g. 4500"
                        value={formData.transportDetails?.annualCabFee ?? ''}
                        onChange={(e) =>
                          updateNested(
                            'transportDetails',
                            'annualCabFee',
                            e.target.value === '' ? '' : Math.max(0, Number(e.target.value) || 0)
                          )
                        }
                        className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300 bg-white font-mono font-bold text-[#1A365D]"
                      />
                    </div>
                  </div>

                  {/* Driver Name, Driver Contact, Cab Photo URL */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                        Driver Name
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Sri Basavaraj Patil"
                        value={formData.transportDetails?.driverName || ''}
                        onChange={(e) =>
                          updateNested('transportDetails', 'driverName', e.target.value)
                        }
                        className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300 bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                        Driver Contact Number
                      </label>
                      <input
                        type="tel"
                        maxLength={10}
                        placeholder="10-digit mobile"
                        value={formData.transportDetails?.driverPhone || ''}
                        onChange={(e) =>
                          updateNested(
                            'transportDetails',
                            'driverPhone',
                            sanitizeDigits(e.target.value, 10)
                          )
                        }
                        className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300 bg-white font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                        Cab Photo URL
                      </label>
                      <input
                        type="text"
                        placeholder="/school-cab.jpg"
                        value={formData.transportDetails?.vehicleImageUrl || '/school-cab.jpg'}
                        onChange={(e) =>
                          updateNested('transportDetails', 'vehicleImageUrl', e.target.value)
                        }
                        className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300 bg-white"
                      />
                    </div>
                  </div>

                  {/* Route Name, Pickup Village/Stop, Pickup Time, Drop Time */}
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                        Route Name
                      </label>
                      <input
                        type="text"
                        placeholder="Route 1: Khanatti – Mallapur – Mudalagi"
                        value={formData.transportDetails?.routeName || ''}
                        onChange={(e) => {
                          updateNested('transportDetails', 'routeName', e.target.value);
                          updateRoot('transportRoute', e.target.value);
                        }}
                        className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300 bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                        Morning Pickup Time
                      </label>
                      <input
                        type="text"
                        placeholder="07:45 AM"
                        value={formData.transportDetails?.pickupTime || ''}
                        onChange={(e) =>
                          updateNested('transportDetails', 'pickupTime', e.target.value)
                        }
                        className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300 bg-white font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                        Evening Drop Time
                      </label>
                      <input
                        type="text"
                        placeholder="04:15 PM"
                        value={formData.transportDetails?.dropTime || ''}
                        onChange={(e) =>
                          updateNested('transportDetails', 'dropTime', e.target.value)
                        }
                        className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300 bg-white font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                      Pickup Village / Stop
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Khanatti Main Circle / Bus Stand"
                      value={formData.transportDetails?.pickupPoint || ''}
                      onChange={(e) =>
                        updateNested('transportDetails', 'pickupPoint', e.target.value)
                      }
                      className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300 bg-white"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* STEP 2: PARENT / GUARDIAN PARTICULARS */}
        {step === 2 && (
          <div className="space-y-4">
            <h3 className="text-sm sm:text-base font-serif font-bold text-brand-navy border-b border-slate-200 pb-2">
              Step 2: Parent / Guardian &amp; Residential Particulars
            </h3>

            {/* Father Particulars */}
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-brand-navy">
                Father / Primary Guardian Particulars
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Father&apos;s Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Ramesh Patil"
                    value={formData.father.name}
                    onChange={(e) => updateNested('father', 'name', e.target.value)}
                    className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    10-Digit Mobile (WhatsApp) *
                  </label>
                  <input
                    type="tel"
                    required
                    maxLength={10}
                    placeholder="9845012345"
                    value={formData.father.mobile}
                    onChange={(e) => {
                      const clean = sanitizeDigits(e.target.value, 10);
                      updateNested('father', 'mobile', clean);
                      updateRoot('primaryPhone', clean);
                    }}
                    className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300 bg-white font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Qualification
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. B.A. / SSLC"
                    value={formData.father.qualification}
                    onChange={(e) => updateNested('father', 'qualification', e.target.value)}
                    className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Profession / Occupation
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Agriculture / Business"
                    value={formData.father.profession}
                    onChange={(e) => updateNested('father', 'profession', e.target.value)}
                    className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Office / Work Address
                  </label>
                  <input
                    type="text"
                    placeholder="Khanatti / Gokak"
                    value={formData.father.officeAddress}
                    onChange={(e) => updateNested('father', 'officeAddress', e.target.value)}
                    className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Email (Optional)
                  </label>
                  <input
                    type="email"
                    placeholder="parent@email.com"
                    value={formData.father.email}
                    onChange={(e) => updateNested('father', 'email', e.target.value)}
                    className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300 bg-white"
                  />
                </div>
              </div>
            </div>

            {/* Mother Particulars */}
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-brand-navy">
                Mother Particulars
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Mother&apos;s Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Kavita Patil"
                    value={formData.mother.name}
                    onChange={(e) => updateNested('mother', 'name', e.target.value)}
                    className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Mother&apos;s Mobile
                  </label>
                  <input
                    type="tel"
                    maxLength={10}
                    placeholder="Optional 10-digit"
                    value={formData.mother.mobile}
                    onChange={(e) =>
                      updateNested('mother', 'mobile', sanitizeDigits(e.target.value, 10))
                    }
                    className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300 bg-white font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Qualification
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. PUC / B.Ed"
                    value={formData.mother.qualification}
                    onChange={(e) => updateNested('mother', 'qualification', e.target.value)}
                    className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Occupation
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Homemaker"
                    value={formData.mother.profession}
                    onChange={(e) => updateNested('mother', 'profession', e.target.value)}
                    className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Annual Family Income (₹)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 1,20,000"
                    value={formData.mother.annualIncome}
                    onChange={(e) => updateNested('mother', 'annualIncome', e.target.value)}
                    className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Office / Work Address
                  </label>
                  <input
                    type="text"
                    placeholder="Optional"
                    value={formData.mother.officeAddress}
                    onChange={(e) => updateNested('mother', 'officeAddress', e.target.value)}
                    className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300 bg-white"
                  />
                </div>
              </div>
            </div>

            {/* Residential Address */}
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-brand-navy">
                Residential Address
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Village / Town *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.residentialAddress.villageOrTown}
                    onChange={(e) =>
                      updateNested('residentialAddress', 'villageOrTown', e.target.value)
                    }
                    className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Taluk</label>
                  <input
                    type="text"
                    value={formData.residentialAddress.taluk}
                    onChange={(e) => updateNested('residentialAddress', 'taluk', e.target.value)}
                    className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">District</label>
                  <input
                    type="text"
                    value={formData.residentialAddress.district}
                    onChange={(e) => updateNested('residentialAddress', 'district', e.target.value)}
                    className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Pincode</label>
                  <input
                    type="text"
                    maxLength={6}
                    value={formData.residentialAddress.pincode}
                    onChange={(e) =>
                      updateNested(
                        'residentialAddress',
                        'pincode',
                        sanitizeDigits(e.target.value, 6)
                      )
                    }
                    className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300 bg-white font-mono"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: ACADEMIC HISTORY & KARNATAKA STATE COMPLIANCE */}
        {step === 3 && (
          <div className="space-y-4">
            <h3 className="text-sm sm:text-base font-serif font-bold text-brand-navy border-b border-slate-200 pb-2">
              Step 3: Academic History &amp; Karnataka State Compliance (STS / PEN / APAAR)
            </h3>

            {/* Statutory IDs Callout Box */}
            <div className="p-4 bg-brand-goldSoft/60 border border-brand-gold/40 rounded-xl space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-brand-navyDark">
                Statutory Karnataka &amp; National Education Identifiers
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Karnataka STS / SATS Number
                  </label>
                  <input
                    type="text"
                    placeholder="9-digit STS Number"
                    value={formData.previousStudy.stsNumber}
                    onChange={(e) => updateNested('previousStudy', 'stsNumber', e.target.value)}
                    className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300 bg-white font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Central PEN (Permanent Edu No.)
                  </label>
                  <input
                    type="text"
                    placeholder="National PEN Number"
                    value={formData.previousStudy.penNumber}
                    onChange={(e) => updateNested('previousStudy', 'penNumber', e.target.value)}
                    className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300 bg-white font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    APAAR ID (One Nation One ID)
                  </label>
                  <input
                    type="text"
                    placeholder="12-digit APAAR ID"
                    value={formData.previousStudy.apaarId}
                    onChange={(e) => updateNested('previousStudy', 'apaarId', e.target.value)}
                    className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300 bg-white font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Previous School Particulars */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Previous School Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Govt Primary School, Khanatti"
                  value={formData.previousStudy.schoolName}
                  onChange={(e) => updateNested('previousStudy', 'schoolName', e.target.value)}
                  className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Previous School Address
                </label>
                <input
                  type="text"
                  placeholder="Village / Town"
                  value={formData.previousStudy.schoolAddress}
                  onChange={(e) => updateNested('previousStudy', 'schoolAddress', e.target.value)}
                  className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Affiliated Board
                </label>
                <select
                  value={formData.previousStudy.affiliatedBoard}
                  onChange={(e) =>
                    updateNested('previousStudy', 'affiliatedBoard', e.target.value)
                  }
                  className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="State Board (KSEAB)">State Board (KSEAB)</option>
                  <option value="CBSE">CBSE</option>
                  <option value="ICSE">ICSE</option>
                  <option value="First Time Admission (Pre-Primary)">
                    First Time Admission (Pre-Primary)
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Last Standard / Class Studied
                </label>
                <input
                  type="text"
                  placeholder="e.g. UKG / Grade 1"
                  value={formData.previousStudy.standardStudied}
                  onChange={(e) =>
                    updateNested('previousStudy', 'standardStudied', e.target.value)
                  }
                  className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300"
                />
              </div>
            </div>

            {/* 3rd Language & School Transport */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  3rd Language Selection (Language III)
                </label>
                <select
                  value={formData.languageIII}
                  onChange={(e) => updateRoot('languageIII', e.target.value)}
                  className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="Kannada">Kannada</option>
                  <option value="Hindi">Hindi</option>
                  <option value="Sanskrit">Sanskrit</option>
                  <option value="None">None / Not Applicable</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  School Van / Transport Required?
                </label>
                <select
                  value={formData.transportRequired ? 'Yes' : 'No'}
                  onChange={(e) => updateRoot('transportRequired', e.target.value === 'Yes')}
                  className="w-full text-xs sm:text-sm p-2 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="No">No (Self-Commute)</option>
                  <option value="Yes">Yes (School Van Required)</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* STEP 4: DOCUMENTS, DECLARATION & SUBMIT */}
        {step === 4 && (
          <div className="space-y-4">
            <h3 className="text-sm sm:text-base font-serif font-bold text-brand-navy border-b border-slate-200 pb-2">
              Step 4: Enclosures Checklist, Document References &amp; Submit
            </h3>

            {/* Physical Enclosures Verification Checklist */}
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
              <span className="text-xs font-bold uppercase tracking-wider text-brand-navy block">
                Physical Enclosures Verified at Office Desk
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {[
                  { key: 'birthCertificate', label: "Copy of Child's Birth Certificate" },
                  { key: 'studentAadhaar', label: "Copy of Student's Aadhaar Card" },
                  { key: 'parentAadhaar', label: "Copy of Father/Mother Aadhaar Card" },
                  { key: 'transferCertificate', label: 'Original Transfer Certificate (TC / SATS)' },
                  { key: 'casteCertificate', label: 'Caste & Income Certificate Copy' },
                  { key: 'passportPhotos', label: '4 Passport Size Photographs' },
                ].map((doc) => (
                  <label
                    key={doc.key}
                    className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer p-1.5 rounded hover:bg-white transition"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(formData.enclosuresSubmitted[doc.key])}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          enclosuresSubmitted: {
                            ...prev.enclosuresSubmitted,
                            [doc.key]: e.target.checked,
                          },
                        }))
                      }
                      className="rounded text-brand-navy focus:ring-brand-gold h-4 w-4"
                    />
                    <span>{doc.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Optional Document Reference / Scan URLs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Student Photo File / Reference (Optional)
                </label>
                <input
                  type="text"
                  placeholder="File ref or URL (e.g. Photo_Submitted.jpg)"
                  value={formData.documents.studentPhotoUrl}
                  onChange={(e) =>
                    updateNested('documents', 'studentPhotoUrl', e.target.value)
                  }
                  className="w-full text-xs p-2 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Birth Certificate Ref / No. (Optional)
                </label>
                <input
                  type="text"
                  placeholder="Certificate No. or Scan URL"
                  value={formData.documents.birthCertificateUrl}
                  onChange={(e) =>
                    updateNested('documents', 'birthCertificateUrl', e.target.value)
                  }
                  className="w-full text-xs p-2 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Student Aadhaar Doc Ref (Optional)
                </label>
                <input
                  type="text"
                  placeholder="Verified Copy on File"
                  value={formData.documents.studentAadhaarUrl}
                  onChange={(e) =>
                    updateNested('documents', 'studentAadhaarUrl', e.target.value)
                  }
                  className="w-full text-xs p-2 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Parent Aadhaar Doc Ref (Optional)
                </label>
                <input
                  type="text"
                  placeholder="Verified Copy on File"
                  value={formData.documents.parentAadhaarUrl}
                  onChange={(e) =>
                    updateNested('documents', 'parentAadhaarUrl', e.target.value)
                  }
                  className="w-full text-xs p-2 rounded-lg border border-slate-300"
                />
              </div>
            </div>

            {/* Admission Fee & Payment Collection inside Step 4 (Last Page of Registration) */}
            <div className="p-4 bg-emerald-50/60 border border-emerald-200 rounded-xl space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200/80 pb-2">
                <div className="flex items-center gap-2">
                  <IndianRupee className="w-4 h-4 text-emerald-700" />
                  <span className="text-xs font-bold uppercase tracking-wider text-brand-navy">
                    Admission Fee &amp; Payment Collection
                  </span>
                </div>
                {rawExistingPaid > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-white text-emerald-800 border border-emerald-300">
                      Previously Paid: ₹{rawExistingPaid.toLocaleString('en-IN')}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const nextReset = !step4ResetFee;
                        setStep4ResetFee(nextReset);
                        if (nextReset) {
                          setStep4TotalFee(10000);
                          setStep4PayingNow(5000);
                          setStep4ClearFullPayment(false);
                        } else {
                          const resolvedTot = Math.max(
                            Number(initialStudent?.feeDetails?.admissionFeeAmount || 10000),
                            rawExistingPaid
                          );
                          setStep4TotalFee(resolvedTot);
                          setStep4PayingNow(0);
                          setStep4ClearFullPayment(resolvedTot - rawExistingPaid === 0);
                        }
                      }}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold border transition cursor-pointer ${
                        step4ResetFee
                          ? 'bg-brand-navy text-white border-brand-navy'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      {step4ResetFee ? 'Cancel Fee Reset' : 'Reset / Edit Fee From Scratch'}
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Total Applicable Fee (₹) */}
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-700 mb-1">
                    Total Applicable Fee (₹)
                  </label>
                  <div className="relative">
                    <span className="absolute left-2.5 top-2 font-mono font-bold text-slate-500 text-xs">
                      ₹
                    </span>
                    <input
                      type="number"
                      min={Math.max(1, existingPaidInForm)}
                      step="1"
                      value={step4TotalFee}
                      onChange={(e) => handleStep4TotalFeeChange(e.target.value)}
                      className="w-full pl-6 pr-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono font-bold text-xs sm:text-sm text-slate-900"
                    />
                  </div>
                  <span className="text-[10px] text-slate-500 mt-0.5 block">
                    Entering ₹10000 auto-populates 50% (₹5000)
                  </span>
                </div>

                {/* Remaining Paying Now (₹) * */}
                <div>
                  <label className="block text-[11px] font-bold uppercase text-brand-navy mb-1">
                    Remaining Paying Now (₹) *
                  </label>
                  <div className="relative">
                    <span className="absolute left-2.5 top-2 font-mono font-bold text-emerald-700 text-xs">
                      ₹
                    </span>
                    <input
                      type="number"
                      min="0"
                      max={step4MaxPayable > 0 ? step4MaxPayable : undefined}
                      step="1"
                      value={step4PayingNow}
                      onChange={(e) => handleStep4PayingNowChange(e.target.value)}
                      className="w-full pl-6 pr-2.5 py-1.5 rounded-lg border-2 border-emerald-500 bg-white font-mono font-bold text-xs sm:text-sm text-emerald-950"
                    />
                  </div>
                  <span className="text-[10px] text-emerald-700 font-semibold mt-0.5 block">
                    Editable installment amount
                  </span>
                </div>

                {/* Payment Mode */}
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-700 mb-1">
                    Payment Mode
                  </label>
                  <select
                    value={step4PaymentMethod}
                    onChange={(e) => setStep4PaymentMethod(e.target.value)}
                    className="w-full text-xs sm:text-sm p-1.5 rounded-lg border border-slate-300 bg-white font-semibold text-brand-navy"
                  >
                    <option value="Cash">Cash / Office Counter</option>
                    <option value="Online_UPI">Online UPI / QR</option>
                  </select>
                </div>
              </div>

              {/* Clear Complete Payment Option inside Form */}
              {step4MaxPayable > 0 && (
                <div className="p-2.5 rounded-lg bg-white border border-emerald-200 flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-800">
                    <input
                      type="checkbox"
                      checked={step4ClearFullPayment}
                      onChange={(e) => handleStep4ToggleClearFull(e.target.checked)}
                      className="rounded text-emerald-600 focus:ring-emerald-500 h-4 w-4 cursor-pointer"
                    />
                    <span>
                      Clear Complete Payment Inside Form (Full ₹
                      {step4MaxPayable.toLocaleString('en-IN')})
                    </span>
                  </label>

                  <div className="flex items-center gap-1.5">
                    {existingPaidInForm === 0 && numericStep4TotalFee > 0 && (
                      <button
                        type="button"
                        onClick={() => handleStep4ToggleClearFull(false)}
                        className="px-2.5 py-1 rounded-md border border-slate-300 bg-slate-50 hover:bg-slate-100 text-[11px] font-bold text-slate-700 cursor-pointer"
                      >
                        50% (₹{Math.round(numericStep4TotalFee / 2).toLocaleString('en-IN')})
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleStep4ToggleClearFull(true)}
                      className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shadow-xs cursor-pointer"
                    >
                      Clear Complete ₹{step4MaxPayable.toLocaleString('en-IN')}
                    </button>
                  </div>
                </div>
              )}

              {/* Live Balance Preview inside Step 4 */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1 text-slate-700">
                <span>
                  Total Paid After Submit:{' '}
                  <strong className="font-mono text-emerald-700">
                    ₹{step4CumulativePaid.toLocaleString('en-IN')}
                  </strong>{' '}
                  / ₹{numericStep4TotalFee.toLocaleString('en-IN')}
                </span>
                <span
                  className={`font-mono font-bold px-2 py-0.5 rounded ${
                    step4BalanceAfter > 0
                      ? 'bg-amber-100 text-amber-900 border border-amber-300'
                      : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                  }`}
                >
                  {step4BalanceAfter > 0
                    ? `Remaining Balance Due: ₹${step4BalanceAfter.toLocaleString('en-IN')} (Partial)`
                    : 'Remaining Balance Due: ₹0 (Complete Payment Cleared)'}
                </span>
              </div>
            </div>

            {/* Institutional Declaration */}
            <label className="flex items-start gap-2.5 p-3.5 bg-blue-50/70 border border-blue-200 rounded-xl text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.declarationAccepted}
                onChange={(e) => updateRoot('declarationAccepted', e.target.checked)}
                className="mt-0.5 rounded text-brand-navy focus:ring-brand-gold h-4 w-4 flex-shrink-0"
              />
              <span>
                <strong>Official Admission Declaration:</strong> I confirm that the student and
                parent particulars for{' '}
                <strong className="text-brand-navy">
                  {formData.studentName || 'the applicant'}
                </strong>{' '}
                have been verified against original Aadhaar and Birth Certificate documents for
                enrollment at Shri Siddharoodha English Medium School, Khanatti.
              </span>
            </label>
          </div>
        )}

        {/* Wizard Footer Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-slate-200">
          <div>
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep((prev) => prev - 1)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg border border-slate-300 transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Previous</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {!isEditing && (
              <button
                type="button"
                onClick={handleSaveDraft}
                className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-bold text-slate-600 hover:bg-slate-50 transition"
              >
                Save Draft
              </button>
            )}

            {step < 4 ? (
              <>
                {isEditing && (
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold rounded-lg shadow transition cursor-pointer"
                    title="Save updated changes on this page immediately"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{submitting ? 'Saving...' : 'Save'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleNextStep}
                  className="inline-flex items-center gap-1.5 px-5 py-2 bg-brand-navy hover:bg-brand-navyDark text-white text-xs font-bold rounded-lg shadow transition cursor-pointer"
                >
                  <span>Next Step</span>
                  <ArrowRight className="w-3.5 h-3.5 text-brand-gold" />
                </button>
              </>
            ) : (
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 px-6 py-2.5 bg-brand-gold hover:bg-brand-goldLight disabled:opacity-60 text-brand-navyDark font-extrabold text-xs uppercase tracking-wider rounded-xl shadow-md transition"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {submitting
                    ? 'Saving...'
                    : isEditing
                    ? 'Save Updated Profile'
                    : 'Confirm Admission & Enroll'}
                </span>
              </button>
            )}
          </div>
        </div>
      </form>
    </div>
  );

  const paymentAndReceiptOverlays = (
    <>
      {showPaymentModal && successInfo && (
        <AdmissionPaymentModal
          isOpen={showPaymentModal}
          student={successInfo}
          onClose={() => setShowPaymentModal(false)}
          onPaymentRecorded={(updatedStudent) => {
            setSuccessInfo(updatedStudent);
            if (onEnrollmentComplete) {
              onEnrollmentComplete(updatedStudent);
            }
          }}
        />
      )}

      {showReceiptModal && successInfo && (
        <PrintableFeeReceipt
          student={successInfo}
          onClose={() => setShowReceiptModal(false)}
        />
      )}

      {showIdCardModal && successInfo && (
        <StudentIdCardModal
          isOpen={showIdCardModal}
          students={[successInfo]}
          title={`Digital Student ID Card — ${successInfo.studentName}`}
          onClose={() => setShowIdCardModal(false)}
        />
      )}
    </>
  );

  if (!isModal) {
    return (
      <>
        {wizardContent}
        {paymentAndReceiptOverlays}
      </>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Direct Student Admission & Onboarding Wizard"
    >
      {wizardContent}
      {paymentAndReceiptOverlays}
    </div>
  );
}
