import { TodoContext } from "@/app/context/todoContext";
import { createHomeStyles } from "@/assets/styles/home.styles";
import useTheme from "@/hooks/useTheme";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useContext, useState } from "react";
import { TextInput, TouchableOpacity, View } from "react-native";

const TodoInput = () => {
  const { colors } = useTheme();
  const homeStyles = createHomeStyles(colors);
  const [inputText, setInputText] = useState<string | undefined>(undefined);
  const { addTodo } = useContext(TodoContext);

  const handleAddTodo = () => {
    if (inputText?.trim()) {
      addTodo(inputText.trim());
      setInputText("");
    }
  };

  return (
    <View style={homeStyles.inputSection}>
      <View style={homeStyles.inputWrapper}>
        <TextInput
          style={homeStyles.input}
          value={inputText}
          onChangeText={setInputText}
          placeholder="What needs to be done?"
          placeholderTextColor={colors.textMuted}
        />
        <TouchableOpacity onPress={handleAddTodo}>
          <LinearGradient
            colors={colors.gradients.primary}
            style={[homeStyles.addButton]}
          >
            <Ionicons name="add" size={24} color={"#fff"} />
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </View>
  );
};

export default TodoInput;
