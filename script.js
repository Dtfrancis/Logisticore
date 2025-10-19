document.addEventListener("DOMContentLoaded", () => {
    const userInput = document.getElementById("userInput");
    const sendButton = document.getElementById("sendButton");
    const chatbotMessages = document.querySelector(".chatbot-messages");
    const checkInventoryButton = document.getElementById("checkInventoryButton");
    const addItemButton = document.getElementById("addItemButton");
    const subtractStockButton = document.getElementById("subtractStockButton");
    const uploadCsvButton = document.getElementById("uploadCsvButton");
    const downloadCsvButton = document.getElementById("downloadCsvButton");
    const csvFileInput = document.getElementById("csvFileInput");
    const chartContainer = document.getElementById("chartContainer");
    const inventoryChartCanvas = document.getElementById("inventoryChart");

    // Visual Inventory Elements
    const useCameraButton = document.getElementById("useCameraButton");
    const uploadImageButton = document.getElementById("uploadImageButton");
    const imageFileInput = document.getElementById("imageFileInput");
    const webcam = document.getElementById("webcam");
    const uploadedImage = document.getElementById("uploadedImage");
    const visualContainer = document.getElementById("visual-container");
    const countProductsButton = document.getElementById("countProductsButton");
    const visualResults = document.getElementById("visual-results");

    let conversationState = "idle";
    let itemToProcess = {};
    let inventoryChart = null;
    let model = undefined; // TensorFlow.js model
    let currentStream = null; // For webcam stream
    let detectedProducts = {}; // To store products detected visually

    let inventory = {};

    // Load the COCO-SSD model
    cocoSsd.load().then(loadedModel => {
        model = loadedModel;
        console.log("COCO-SSD model loaded.");
    });

    const hideChart = () => {
        chartContainer.style.display = "none";
    };

    const hideVisuals = () => {
        if (currentStream) {
            currentStream.getTracks().forEach(track => track.stop());
            webcam.srcObject = null;
        }
        visualContainer.style.display = "none";
        webcam.style.display = "none";
        uploadedImage.style.display = "none";
        countProductsButton.style.display = "none";
        visualResults.innerHTML = "";
    };

    const levenshteinDistance = (a, b) => {
        if (a.length === 0) return b.length;
        if (b.length === 0) return a.length;
        const matrix = [];
        for (let i = 0; i <= b.length; i++) {
            matrix[i] = [i];
        }
        for (let j = 0; j <= a.length; j++) {
            matrix[0][j] = j;
        }
        for (let i = 1; i <= b.length; i++) {
            for (let j = 1; j <= a.length; j++) {
                if (b.charAt(i - 1) === a.charAt(j - 1)) {
                    matrix[i][j] = matrix[i - 1][j - 1];
                } else {
                    matrix[i][j] = Math.min(
                        matrix[i - 1][j - 1] + 1, // substitution
                        matrix[i][j - 1] + 1, // insertion
                        matrix[i - 1][j] + 1 // deletion
                    );
                }
            }
        }
        return matrix[b.length][a.length];
    };

    const findMostSimilarItem = (item) => {
        let minDistance = Infinity;
        let mostSimilarItem = null;
        for (const inventoryItem in inventory) {
            const distance = levenshteinDistance(item, inventoryItem);
            if (distance < minDistance) {
                minDistance = distance;
                mostSimilarItem = inventoryItem;
            }
        }
        // Threshold: only suggest if distance is 2 or less, and not 0 (exact match)
        if (minDistance > 0 && minDistance <= 2) {
            return mostSimilarItem;
        }
        return null;
    };

    const processInput = (input) => {
        const lowerInput = input.toLowerCase();
        let botResponse = "I'm sorry, I don't understand.";

        if (conversationState === "idle") {
            hideChart();
            hideVisuals();
            if (lowerInput.includes("check inventory")) {
                renderInventoryChart();
                return null; // No bot response needed, chart is shown
            } else if (lowerInput.startsWith("check stock of")) {
                const item = lowerInput.split("check stock of ")[1];
                if (inventory[item]) {
                    botResponse = `There are ${inventory[item].stock} ${item} in stock.`;
                } else {
                    botResponse = `I couldn't find ${item} in the inventory.`;
                }
            }
        } else if (conversationState === "awaiting_item_name" || conversationState === "awaiting_item_to_subtract") {
            const action = conversationState === "awaiting_item_name" ? "add" : "subtract";
            const similarItem = findMostSimilarItem(lowerInput);
            itemToProcess = { originalItem: lowerInput, action: action, similarItem: similarItem };

            if (similarItem) {
                conversationState = "awaiting_similarity_confirmation";
                botResponse = `Did you mean '${similarItem}'? (yes/no)`;
            } else {
                itemToProcess.finalItem = itemToProcess.originalItem;
                conversationState = `awaiting_quantity`;
                botResponse = `How many ${itemToProcess.finalItem} would you like to ${itemToProcess.action}?`;
            }
        } else if (conversationState === "awaiting_similarity_confirmation") {
            if (lowerInput === 'yes') {
                itemToProcess.finalItem = itemToProcess.similarItem;
            } else {
                itemToProcess.finalItem = itemToProcess.originalItem;
            }
            conversationState = `awaiting_quantity`;
            botResponse = `How many ${itemToProcess.finalItem} would you like to ${itemToProcess.action}?`;

        } else if (conversationState === "awaiting_quantity") {
            const quantity = parseInt(lowerInput);
            const item = itemToProcess.finalItem;

            if (!isNaN(quantity)) {
                if (itemToProcess.action === "add") {
                    if (inventory[item]) {
                        inventory[item].stock += quantity;
                    } else {
                        inventory[item] = { stock: quantity, description: "" };
                    }
                    botResponse = `Added ${quantity} ${item}. New stock is ${inventory[item].stock}.`;
                } else if (itemToProcess.action === "subtract") {
                    if (inventory[item]) {
                        if (inventory[item].stock >= quantity) {
                            inventory[item].stock -= quantity;
                            botResponse = `Subtracted ${quantity} ${item}. New stock is ${inventory[item].stock}.`;
                        } else {
                            botResponse = `Not enough ${item} in stock to subtract ${quantity}.`;
                        }
                    } else {
                         botResponse = `Cannot subtract from ${item} as it is not in the inventory.`;
                    }
                }
                conversationState = "idle";
                itemToProcess = {};
            } else {
                botResponse = "Please enter a valid number.";
            }
        } else if (conversationState === "awaiting_visual_inventory_confirmation") {
            if (lowerInput === 'yes') {
                let updateMessage = "Updating inventory with detected items:<br>";
                for (const item in detectedProducts) {
                    const count = detectedProducts[item];
                    if (inventory[item]) {
                        inventory[item].stock += count;
                    } else {
                        inventory[item] = { stock: count, description: "" };
                    }
                    updateMessage += `${item}: +${count}<br>`;
                }
                botResponse = updateMessage;
            } else {
                botResponse = "Inventory not updated.";
            }
            detectedProducts = {};
            conversationState = "idle";
            hideVisuals();
        }

        return botResponse;
    };

    const renderInventoryChart = () => {
        chartContainer.style.display = "block";
        const labels = Object.keys(inventory);
        const data = labels.map(label => inventory[label].stock);
        const backgroundColors = data.map(stock => stock < 40 ? 'rgba(255, 99, 132, 0.2)' : 'rgba(75, 192, 192, 0.2)');
        const borderColors = data.map(stock => stock < 40 ? 'rgba(255, 99, 132, 1)' : 'rgba(75, 192, 192, 1)');

        if (inventoryChart) {
            inventoryChart.destroy();
        }

        inventoryChart = new Chart(inventoryChartCanvas, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Stock Amount',
                    data: data,
                    backgroundColor: backgroundColors,
                    borderColor: borderColors,
                    borderWidth: 1
                }]
            },
            options: {
                scales: {
                    y: {
                        beginAtZero: true
                    }
                }
            }
        });
    };

    const detectProducts = async (source) => {
        if (!model) {
            visualResults.innerHTML = "<p>Loading model, please wait...</p>";
            return;
        }
        visualResults.innerHTML = "<p>Detecting objects...</p>";
        const predictions = await model.detect(source);
        detectedProducts = {};

        if (predictions.length === 0) {
            visualResults.innerHTML = "<p>No objects detected.</p>";
            return;
        }

        let resultsHtml = "<p>Detected:</p><ul>";
        predictions.forEach(p => {
            const className = p.class.toLowerCase();
            detectedProducts[className] = (detectedProducts[className] || 0) + 1;
        });

        for (const item in detectedProducts) {
            resultsHtml += `<li>${item}: ${detectedProducts[item]}</li>`;
        }
        resultsHtml += "</ul>";
        visualResults.innerHTML = resultsHtml;

        addMessage("I detected the following items. Would you like to add them to inventory? (yes/no)", "bot-message");
        conversationState = "awaiting_visual_inventory_confirmation";
    };

    const addMessage = (message, sender) => {
        const messageElement = document.createElement("div");
        messageElement.classList.add("message", sender);
        messageElement.innerHTML = message;
        chatbotMessages.appendChild(messageElement);
        chatbotMessages.scrollTop = chatbotMessages.scrollHeight;
    };

    const handleUserInput = () => {
        const userMessage = userInput.value.trim();
        if (userMessage) {
            addMessage(userMessage, "user-message");
            const botResponse = processInput(userMessage);
            if (botResponse) {
                setTimeout(() => addMessage(botResponse, "bot-message"), 500);
            }
            userInput.value = "";
        }
    };

    sendButton.addEventListener("click", handleUserInput);
    userInput.addEventListener("keypress", (e) => {
        if (e.key === "Enter") {
            handleUserInput();
        }
    });

    checkInventoryButton.addEventListener("click", () => {
        processInput("check inventory");
    });

    addItemButton.addEventListener("click", () => {
        hideChart();
        hideVisuals();
        conversationState = "awaiting_item_name";
        addMessage("What item would you like to add?", "bot-message");
    });

    subtractStockButton.addEventListener("click", () => {
        hideChart();
        hideVisuals();
        conversationState = "awaiting_item_to_subtract";
        addMessage("What item would you like to subtract stock from?", "bot-message");
    });

    downloadCsvButton.addEventListener("click", () => {
        const csv = Papa.unparse(Object.keys(inventory).map(item => {
            return {
                Item: item,
                Stock: inventory[item].stock
            }
        }));
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement("a");
        const url = URL.createObjectURL(blob);
        link.setAttribute("href", url);
        link.setAttribute("download", "inventory.csv");
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    });

    uploadCsvButton.addEventListener("click", () => {
        csvFileInput.click();
    });

    csvFileInput.addEventListener("change", (event) => {
        const file = event.target.files[0];
        if (!file) {
            return;
        }
        Papa.parse(file, {
            header: true,
            complete: function(results) {
                const newInventory = {};
                results.data.forEach(row => {
                    if (row.Item) {
                        newInventory[row.Item.toLowerCase()] = {
                            stock: parseInt(row.Stock) || 0,
                            description: ''
                        };
                    }
                });
                inventory = newInventory;
                addMessage("Inventory updated from CSV.", "bot-message");
                renderInventoryChart();
            }
        });
    });

    // Visual Inventory Event Listeners
    useCameraButton.addEventListener("click", async () => {
        hideChart();
        hideVisuals();
        visualContainer.style.display = "block";
        webcam.style.display = "block";
        countProductsButton.style.display = "block";
        try {
            currentStream = await navigator.mediaDevices.getUserMedia({ video: true });
            webcam.srcObject = currentStream;
            addMessage("Camera started. Click 'Count Products' to detect items.", "bot-message");
        } catch (err) {
            console.error("Error accessing camera: ", err);
            addMessage("Could not access camera. Please ensure you have a webcam and granted permissions.", "bot-message");
        }
    });

    uploadImageButton.addEventListener("click", () => {
        hideChart();
        hideVisuals();
        imageFileInput.click();
    });

    imageFileInput.addEventListener("change", (event) => {
        const file = event.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (e) => {
            uploadedImage.src = e.target.result;
            visualContainer.style.display = "block";
            uploadedImage.style.display = "block";
            countProductsButton.style.display = "block";
            addMessage("Image uploaded. Click 'Count Products' to detect items.", "bot-message");
        };
        reader.readAsDataURL(file);
    });

    countProductsButton.addEventListener("click", () => {
        if (webcam.style.display === "block") {
            detectProducts(webcam);
        } else if (uploadedImage.style.display === "block") {
            detectProducts(uploadedImage);
        }
    });
});