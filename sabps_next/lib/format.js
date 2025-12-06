export const formatDate = (dateString) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    // Check if date is valid
    if (isNaN(date.getTime())) return dateString;
    
    return date.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
    });
};

export const formatTime = (timeString) => {
    if (!timeString) return '-';
    // Handle "HH:mm:ss" or "HH:mm"
    const [h, m] = timeString.split(':');
    if (!h || !m) return timeString;
    return `${h}:${m}`;
};
