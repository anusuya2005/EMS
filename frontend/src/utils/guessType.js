// Pick a document type from the file name. HR can change it before uploading.
export const guessType = (fileName) => {
    const name = fileName.toLowerCase();
    if (/aadh?aa?r/.test(name)) return "aadhaar";
    if (/(^|[^a-z])pan([^a-z]|$)/.test(name)) return "pan";
    if (/resume|(^|[^a-z])cv([^a-z]|$)/.test(name)) return "resume";
    if (/relieving/.test(name)) return "relievingLetter";
    if (/experience/.test(name)) return "experienceCertificate";
    if (/salary|pay ?slip/.test(name)) return "salarySlips";
    if (/form[ _-]?16/.test(name)) return "form16";
    if (/10th|tenth|sslc/.test(name)) return "tenthMarksheet";
    if (/12th|twelfth|hsc/.test(name)) return "twelfthMarksheet";
    if (/offer/.test(name)) return "offerLetter";
    if (/medical|fitness/.test(name)) return "medicalCertificate";
    if (/police|(^|[^a-z])pcc([^a-z]|$)/.test(name)) return "policeVerification";
    if (/photo/.test(name)) return "passportPhoto";
    if (/passport/.test(name)) return "passport";
    if (/address|electricity/.test(name)) return "addressProof";
    if (/cheque|passbook/.test(name)) return "cancelledCheque";
    if (/education|degree|mark ?sheet|certificate/.test(name)) return "educationCertificate";
    return "";
};
