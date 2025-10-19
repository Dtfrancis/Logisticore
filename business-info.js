document.addEventListener("DOMContentLoaded", () => {
    const addFieldButton = document.getElementById("addFieldButton");
    const customFieldsContainer = document.getElementById("customFieldsContainer");
    const businessInfoForm = document.getElementById("businessInfoForm");

    let fieldCounter = 0;

    addFieldButton.addEventListener("click", () => {
        fieldCounter++;
        const newField = document.createElement("div");
        newField.classList.add("form-group");
        newField.innerHTML = `
            <label for="customField_${fieldCounter}">Custom Field ${fieldCounter}</label>
            <input type="text" id="customField_${fieldCounter}" name="customField_${fieldCounter}" placeholder="Enter field name">
        `;
        customFieldsContainer.appendChild(newField);
    });

    businessInfoForm.addEventListener("submit", (e) => {
        e.preventDefault();

        const formData = new FormData(businessInfoForm);
        const data = {
            businessName: formData.get("businessName"),
            customFields: []
        };

        for (let i = 1; i <= fieldCounter; i++) {
            const fieldName = formData.get(`customField_${i}`);
            if (fieldName) {
                data.customFields.push(fieldName);
            }
        }

        // Save data to localStorage
        localStorage.setItem("businessInfo", JSON.stringify(data));

        // Redirect to the main chatbot page
        window.location.href = "index.html";
    });
});