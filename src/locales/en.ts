/** English product copy. Keep keys aligned with the other locale. */
export default {
  // ================================
  // COMMON
  // ================================

  common: {
    save: "Save",
    cancel: "Cancel",
    confirm: "Confirm",
    loading: "Loading...",
    error: "Something went wrong",
    retry: "Try Again",
    yes: "Yes",
    no: "No",
    close: "Close",
    back: "Back",
  },

  // ================================
  // TABS
  // ================================

  tabs: {
    home: "Home",
    categories: "Categories",
    bookings: "Bookings",
    profile: "Profile",
  },

  // ================================
  // PROFILE
  // ================================

  profile: {
    title: "Profile",
    account: "Account",
    name: "Name",
    email: "Email",

    userFallback: "User",
    notProvided: "Not provided",

    language: "Language",
    english: "English",
    arabic: "العربية",

    logout: "Log out",

    adminPanel: "Admin Panel",

    adminDescription: "Review provider applications",

    providerDashboard: "Provider Dashboard",

    providerDescription: "Manage bookings and jobs",

    becomeProvider: "Become a Provider",

    becomeProviderDescription: "Offer services and receive bookings",

    continueApplication: "Continue Provider Application",

    continueApplicationDescription: "Complete your provider application",

    applicationPending: "Provider Application Pending",

    applicationPendingDescription: "Your application is under review",

    applicationRejected: "Provider Application Rejected",

    applicationRejectedDescription: "Review the reason and apply again",
  },

  // ================================
  // HOME
  // ================================

  home: {
    title: "Home Services",

    welcome: "Welcome",

    heroTitle: "Trusted help for your home",

    heroDescription:
      "Find skilled service providers, compare services and book the right professional for your needs.",

    browseServices: "Browse Services",

    categories: "Popular Categories",

    categoriesDescription: "What do you need help with?",

    viewAll: "View All",

    servicesCount: "{{count}} service",

    servicesCount_other: "{{count}} services",

    howItWorks: "How It Works",

    step1Title: "Choose a service",

    step1Description: "Browse categories and select the service you need.",

    step2Title: "Choose a provider",

    step2Description: "Compare providers, prices and availability.",

    step3Title: "Book your appointment",

    step3Description:
      "Select a convenient date and time and confirm your booking.",
  },

  // ================================
  // CATEGORIES
  // ================================

  categories: {
    title: "Categories",

    allCategories: "All Categories",

    subtitle: "Find the service you need",

    loading: "Loading categories...",

    loadError: "We couldn't load the categories.",

    noCategories: "No categories found",

    emptyDescription: "Categories will appear here.",

    service: "Service",

    services: "Services",
  },

  // ================================
  // SERVICES
  // ================================

  services: {
    title: "Services",

    providers: "Providers",

    startingFrom: "Starting from",

    loading: "Loading services...",

    loadError: "Couldn't load services",

    availableServices: "Available Services",

    availableCount: "{{count}} service available",

    availableCount_other: "{{count}} services available",

    noServices: "No services yet",

    emptyDescription: "No services are available in this category.",
  },

  // ================================
  // BOOKING
  // ================================
  booking: {
    title: "Book Service",

    loading: "Loading booking...",

    loadError: "Couldn't load booking",

    loadErrorDescription:
      "Something went wrong while loading the booking information.",

    goBack: "Go Back",

    bookNow: "Book Now",

    chooseService: "Choose Service",

    selectDate: "Choose Date",

    selectTime: "Choose Time",

    noAvailableDates: "No available dates in the next 14 days.",

    noAvailableTimes: "No available times for this date.",

    serviceAddress: "Service Address",

    address: "Address",

    addressPlaceholder: "Enter your address",

    notes: "Notes",

    notesPlaceholder: "Describe the problem or add any notes...",

    price: "Price",

    summary: "Booking Summary",

    service: "Service",

    date: "Date",

    time: "Time",

    total: "Total",

    confirmBooking: "Confirm Booking",

    submitting: "Confirming booking...",

    submitError: "Couldn't create the booking. Please try again.",

    myBookings: "My Bookings",

    bookingDetails: "Booking Details",

    cancelBooking: "Cancel Booking",

    bookingCreated: "Booking created successfully",
  },

  bookingSuccess: {
    title: "Booking Requested",

    description:
      "Your booking request has been sent successfully to the service provider.",

    bookingId: "Booking ID",

    nextStep:
      "The provider can now review your request. You can follow the booking status from My Bookings.",

    viewBookings: "View My Bookings",

    backHome: "Back to Home",
  },

  myBookings: {
    title: "My Bookings",

    subtitle: "Track and manage your home services",

    loading: "Loading bookings...",

    loadError: "Couldn't load bookings",

    loadErrorDescription: "Something went wrong while loading your bookings.",

    empty: "No bookings yet",

    emptyDescription: "Your service bookings will appear here.",
  },

  bookingDetails: {
    title: "Booking Details",

    loading: "Loading booking...",

    loadError: "Couldn't load booking",

    loadErrorDescription: "Something went wrong while loading this booking.",

    status: "Booking Status",

    provider: "Service Provider",

    appointment: "Appointment",

    notes: "Notes",

    bookingId: "Booking ID",

    cancelBooking: "Cancel Booking",

    cancelling: "Cancelling...",

    cancelTitle: "Cancel Booking",

    cancelDescription: "Are you sure you want to cancel this booking?",

    keepBooking: "Keep Booking",

    cancelledTitle: "Booking Cancelled",

    cancelledDescription: "Your booking has been cancelled successfully.",

    actionError: "Couldn't complete the request. Please try again.",
  },
  // ================================
  // PROVIDER
  // ================================

  provider: {
    dashboard: "Provider Dashboard",

    manageBookings: "Manage your bookings",

    overview: "Overview",

    new: "New",

    active: "Active",

    completed: "Completed",

    total: "Total",

    newRequests: "New Requests",

    activeJobs: "Active Jobs",

    noNewRequests: "No new requests",

    noNewRequestsDescription: "New customer bookings will appear here.",

    noActiveJobs: "No active jobs right now.",

    accept: "Accept",

    reject: "Reject",

    onMyWay: "On My Way",

    startJob: "Start Job",

    completeJob: "Complete Job",

    customerNotes: "Customer Notes",

    workingHours: "Working Hours",

    servicesPrices: "Services & Prices",
    loadingDashboard: "Loading dashboard...",

    providerFallback: "Provider",

    activeStatus: "Active",
  },

  errors: {
    authenticationRequired: "Authentication is required.",

    accountNotFound: "Provider account not found.",

    notApproved: "Your provider account is not approved yet.",

    inactive: "Your provider account is inactive.",

    bookingNotFound: "Booking not found.",

    generic: "Something went wrong. Please try again.",
  },

  providerProfile: {
    title: "Provider Profile",

    loading: "Loading provider...",

    loadError: "Couldn't load provider",

    loadErrorDescription: "Something went wrong while loading this provider.",

    yearsExperience: "Years Experience",

    services: "Services",

    about: "About",

    defaultBio: "Professional home service provider.",

    noServices: "No services available",

    startingPrice: "Starting price",

    workingHours: "Working Hours",

    weeklyAvailability: "Provider weekly availability",

    noWorkingHours: "No working hours available",

    closed: "Closed",

    bookProvider: "Book Provider",
  },

  becomeProvider: {
    title: "Become a Provider",
    subtitle: "Complete your provider profile",

    loading: "Loading application...",

    introTitle: "Start offering services",
    introDescription:
      "Complete your information, choose your services, set your prices and working hours.",

    pendingTitle: "Application Pending",
    pendingDescription: "Your provider application is currently under review.",

    approvedTitle: "You're a Provider",
    approvedDescription: "Your provider account has been approved.",

    rejectedTitle: "Previous application rejected",
    rejectedDescription: "Update your information and apply again.",

    personalTitle: "Personal Information",
    personalSubtitle: "Tell us about yourself",

    fullName: "Full Name *",
    fullNamePlaceholder: "Full name",

    phone: "Phone Number *",

    email: "Email",
    emailPlaceholder: "Email",

    city: "City *",
    cityPlaceholder: "Bethlehem",

    experience: "Years of Experience",

    aboutYou: "About You",
    bioPlaceholder: "Tell customers about your experience...",

    personalSaved: "Personal information saved.",

    saveInformation: "Save Information",

    servicesTitle: "Services & Prices",

    servicesSubtitle: "Select the services you offer",

    noServices: "No services available.",

    startingPrice: "Starting Price",

    servicesSaved: "Services and prices saved.",

    saveServices: "Save Services",

    workingHoursTitle: "Working Hours",

    workingHoursSubtitle: "Choose the days and hours you're available",

    timeHint: "Use 24-hour format, for example 09:00 to 17:00.",

    notAvailable: "Not available",

    startTime: "Start Time",

    endTime: "End Time",

    hoursSaved: "Working hours saved successfully.",

    saveWorkingHours: "Save Working Hours",

    reviewTitle: "Review & Submit",

    reviewSubtitle: "Review your application before sending it",

    selectedServicesCount_one: "{{count}} service selected",

    selectedServicesCount_other: "{{count}} services selected",

    workingDaysCount_one: "{{count}} working day",

    workingDaysCount_other: "{{count}} working days",

    submitWarning:
      "After submitting, your application will be sent for review and you won't be able to edit it while it is pending.",

    submitApplication: "Submit Application",

    errors: {
      authenticationRequired: "Authentication is required.",

      fullNameRequired: "Full name is required.",

      phoneRequired: "Phone number is required.",

      cityRequired: "City is required.",

      invalidExperience: "Please enter valid years of experience.",

      selectService: "Select at least one service.",

      invalidPrice: "Enter a valid price for every selected service.",

      selectWorkingDay: "Select at least one working day.",

      invalidTime: "Please enter a valid working time.",

      invalidTimeForDay: "Enter a valid time for {{day}}. Example: 09:00",

      endAfterStart: "End time must be after start time.",

      endAfterStartForDay: "End time must be after start time for {{day}}.",

      saveServicesFirst: "Save your services first.",

      saveHoursFirst: "Save your working hours first.",

      savePersonalFirst: "Save your personal information first.",

      alreadyPending: "Your application is already under review.",

      alreadyApproved: "Your provider account is already approved.",

      applicationNotFound: "Provider application not found.",

      completeHours: "Complete your working hours.",

      invalidService: "One or more selected services are invalid.",

      loadApplication: "Couldn't load your application.",

      loadServices: "Couldn't load services.",

      loadHours: "Couldn't load working hours.",

      saveApplication: "Couldn't save your information.",

      saveServices: "Couldn't save your services.",

      saveHours: "Couldn't save your working hours.",

      submitApplication: "Couldn't submit your application.",
    },
  },

  // ================================
  // ADMIN
  // ================================

  admin: {
    panel: "Admin Panel",

    providerApplications: "Provider Applications",

    pendingApplications: "Pending Applications",

    reviewProviderRequests: "Review provider requests",

    viewApplication: "View Application",

    approve: "Approve Provider",

    reject: "Reject Application",

    rejectionReason: "Rejection Reason",

    noApplications: "No pending applications",

    loadingApplications: "Loading applications...",

    loadingApplication: "Loading application...",

    pendingApplicationsDescription:
      "Review the provider's information, services, prices and working hours before approval.",

    noApplicationsDescription: "New provider applications will appear here.",

    noCity: "No city",

    status: "Status",

    statusPending: "Pending",

    statusApproved: "Approved",

    statusRejected: "Rejected",

    statusDraft: "Draft",

    experience: "Experience",

    experienceYears_one: "{{count}} year",

    experienceYears_other: "{{count}} years",

    providerApplication: "Provider Application",

    reviewFullApplication: "Review full application",

    personalInformation: "Personal Information",

    phone: "Phone",

    email: "Email",

    city: "City",

    aboutProvider: "About Provider",

    noDescription: "No description provided.",

    servicesPrices: "Services & Prices",

    noServicesSelected: "No services selected.",

    workingHours: "Working Hours",

    closed: "Closed",

    adminDecision: "Admin Decision",

    decisionDescription:
      "Review all provider information before making a final decision.",

    approveConfirm: "Are you sure you want to approve this provider?",

    approveAction: "Approve",

    rejectConfirm: "Are you sure you want to reject this application?",

    rejectAction: "Reject",

    rejectionReasonDescription:
      "This reason will be shown to the provider so they can correct their application.",

    rejectionReasonPlaceholder: "Explain why the application was rejected...",

    confirmReject: "Confirm Reject",

    errors: {
      authenticationRequired: "Authentication is required.",

      forbidden: "You don't have permission to access the admin panel.",

      loadApplications: "Couldn't load provider applications.",

      loadApplication: "Couldn't load this application.",

      updateApplication: "Couldn't update the application.",

      applicationNotFound: "Provider application not found.",

      rejectionReasonRequired: "Please enter a rejection reason.",

      noLongerPending: "This application is no longer pending.",
    },
  },

  // ================================
  // STATUS
  // ================================

  status: {
    pending: "Pending",

    confirmed: "Confirmed",

    on_the_way: "On The Way",

    in_progress: "In Progress",

    completed: "Completed",

    cancelled: "Cancelled",
  },
  db: {
    categories: {
      automotive: {
        name: "Vehicle care",
        description: "Care for your car, from your doorstep",
      },
      plumbing: {
        name: "Plumbing",
        description: "Plumbing repair and installation services",
      },

      cleaning: {
        name: "Cleaning",
        description: "Professional home cleaning services",
      },

      carpentry: {
        name: "Carpentry",
        description: "Carpentry and furniture repair services",
      },

      electrical: {
        name: "Electrical",
        description: "Electrical repair and installation services",
      },

      "ac-repair": {
        name: "AC Repair",
        description: "Air conditioning repair and maintenance",
      },

      painting: {
        name: "Painting",
        description: "Home painting and decoration services",
      },

      "home-salon": {
        name: "Home Salon",
        description: "Personal care services at home",
      },
    },
    services: {
      "car-pickup-repair-return": {
        name: "Pickup, repair & return",
        description:
          "Pickup and diagnosis, an approved repair quote, then return to your door. The appointment is for pickup; repair duration depends on diagnosis.",
      },
      "mobile-car-diagnostics": {
        name: "Mobile car diagnosis",
        description:
          "Diagnose the fault at your location. Additional work requires agreement.",
      },
      "car-battery-assistance": {
        name: "Battery assistance",
        description:
          "Battery testing and starting assistance. Replacement parts require agreement.",
      },
      // =====================================
      // CLEANING
      // =====================================

      "standard-home-cleaning": {
        name: "Standard Home Cleaning",
        description:
          "General cleaning for bedrooms, living rooms, kitchens and bathrooms.",
      },

      "deep-cleaning": {
        name: "Deep Cleaning",
        description: "Detailed deep cleaning for your entire home.",
      },

      "sofa-cleaning": {
        name: "Sofa Cleaning",
        description: "Professional sofa and upholstery cleaning.",
      },

      // =====================================
      // PLUMBING
      // =====================================

      "water-leak-repair": {
        name: "Water Leak Repair",
        description: "Detect and repair water leaks around your home.",
      },

      "faucet-repair": {
        name: "Faucet Repair",
        description: "Repair or replace damaged faucets.",
      },

      "drain-cleaning": {
        name: "Drain Cleaning",
        description: "Clear blocked sinks and drainage systems.",
      },

      // =====================================
      // ELECTRICAL
      // =====================================

      "light-installation": {
        name: "Light Installation",
        description: "Install ceiling lights, lamps and lighting fixtures.",
      },

      "socket-repair": {
        name: "Socket Repair",
        description: "Repair or replace electrical sockets.",
      },

      "electrical-inspection": {
        name: "Electrical Inspection",
        description: "Inspect home electrical systems and identify problems.",
      },

      // =====================================
      // CARPENTRY
      // =====================================

      "door-repair": {
        name: "Door Repair",
        description: "Repair wooden doors, hinges and frames.",
      },

      "furniture-repair": {
        name: "Furniture Repair",
        description: "Repair damaged home furniture.",
      },

      "furniture-assembly": {
        name: "Furniture Assembly",
        description: "Professional furniture assembly service.",
      },

      // =====================================
      // AC
      // =====================================

      "ac-maintenance": {
        name: "AC Maintenance",
        description: "General air conditioning maintenance.",
      },

      "ac-cleaning": {
        name: "AC Cleaning",
        description: "Clean air conditioning units and filters.",
      },

      "air-conditioner-repair": {
        name: "AC Repair",
        description: "Diagnose and repair air conditioning problems.",
      },

      // =====================================
      // PAINTING
      // =====================================

      "interior-painting": {
        name: "Interior Painting",
        description: "Professional painting for rooms and interior walls.",
      },

      "exterior-painting": {
        name: "Exterior Painting",
        description: "Exterior home and wall painting service.",
      },

      "wall-touch-up": {
        name: "Wall Touch Up",
        description: "Small paint repairs and wall touch-ups.",
      },

      // =====================================
      // HOME SALON
      // =====================================

      "home-haircut": {
        name: "Haircut",
        description: "Professional haircut service at home.",
      },

      "hair-styling": {
        name: "Hair Styling",
        description: "Professional hair styling at home.",
      },

      "home-beauty-service": {
        name: "Beauty Service",
        description: "Personal beauty and care service at home.",
      },
    },
  },

  serviceDetails: {
    title: "Service Details",

    loading: "Loading service...",

    loadError: "Couldn't load service",

    loadErrorDescription: "Something went wrong while loading this service.",

    defaultDescription:
      "Professional home service provided by trusted service providers.",

    about: "About this service",

    information: "Service Information",

    category: "Category",

    status: "Status",

    available: "Available",

    availableProviders: "Available Providers",

    chooseProvider: "Choose a provider for this service",

    loadingProviders: "Loading providers...",

    providersLoadError: "Couldn't load providers.",

    noProviders: "No providers available",

    noProvidersDescription:
      "There are currently no providers available for this service.",

    price: "Price",

    experienceYears: "{{count}} year experience",

    experienceYears_other: "{{count}} years experience",

    verified: "Verified",

    viewProvider: "View Provider",
  },

  weekdays: {
    sunday: "Sunday",
    monday: "Monday",
    tuesday: "Tuesday",
    wednesday: "Wednesday",
    thursday: "Thursday",
    friday: "Friday",
    saturday: "Saturday",
  },
};
