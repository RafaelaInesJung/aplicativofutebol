import { useState } from 'react';
import { StyleSheet, Text, View, Pressable, Image, TextInput, Alert, ActivityIndicator, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../constants/Colors';
import { supabase } from '../lib/supabase';
import { ResponsiveContainer } from '../components/ResponsiveContainer';

export default function RegisterScreen() {
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [loading, setLoading] = useState(false);

    async function handleRegister() {
        console.log('Botão pressionado! Dados:', { name, email, password });
        if (!name || !email || !password || !confirmPassword) {
            Alert.alert('Campos obrigatórios', 'Por favor, preencha todos os campos.');
            return;
        }

        if (password !== confirmPassword) {
            Alert.alert('Erro', 'As senhas não coincidem.');
            return;
        }

        setLoading(true);

        // 1. Create Auth User
        const { data: { session }, error } = await supabase.auth.signUp({
            email: email,
            password: password,
            options: {
                data: {
                    full_name: name, // Save name in metadata for now
                }
            }
        });

        if (error) {
            Alert.alert('Erro ao criar conta', error.message);
            setLoading(false);
            return;
        }

        if (!session) {
            Alert.alert('Sucesso', 'Verifique seu e-mail para confirmar a conta!');
            router.back(); // Go back to login
        } else {
            // 2. We could create a Profile row here if needed, but Metadata often suffices for simple apps
            // For now, let's just go to dashboard
            router.replace('/dashboard');
        }
        setLoading(false);
    }

    return (
        <SafeAreaView style={styles.container}>
            <ResponsiveContainer>
                <ScrollView contentContainerStyle={styles.content}>
                    <View style={styles.header}>
                        <Pressable onPress={() => router.back()} style={styles.backButton}>
                            <Text style={styles.backButtonText}>← Voltar</Text>
                        </Pressable>
                        <Text style={styles.title}>CRIAR CONTA</Text>
                    </View>

                    <View style={styles.form}>
                        <Text style={styles.label}>NOME DO JOGADOR</Text>
                        <TextInput
                            style={styles.input}
                            placeholder="Seu nome ou apelido"
                            placeholderTextColor="#666"
                            value={name}
                            onChangeText={setName}
                        />

                        <Text style={styles.label}>E-MAIL</Text>
                        <TextInput
                            style={styles.input}
                            placeholder="seu@email.com"
                            placeholderTextColor="#666"
                            value={email}
                            onChangeText={setEmail}
                            autoCapitalize="none"
                            keyboardType="email-address"
                        />

                        <Text style={styles.label}>SENHA</Text>
                        <TextInput
                            style={styles.input}
                            placeholder="••••••••"
                            placeholderTextColor="#666"
                            secureTextEntry
                            value={password}
                            onChangeText={setPassword}
                        />

                        <Text style={styles.label}>CONFIRMAR SENHA</Text>
                        <TextInput
                            style={styles.input}
                            placeholder="••••••••"
                            placeholderTextColor="#666"
                            secureTextEntry
                            value={confirmPassword}
                            onChangeText={setConfirmPassword}
                        />

                        <Pressable
                            style={styles.button}
                            onPress={handleRegister}
                            disabled={loading}
                        >
                            {loading ? (
                                <ActivityIndicator color="#000" />
                            ) : (
                                <Text style={styles.buttonText}>FINALIZAR CADASTRO</Text>
                            )}
                        </Pressable>
                    </View>
                </ScrollView>
            </ResponsiveContainer>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#05100a',
    },
    content: {
        padding: 32,
        justifyContent: 'center',
    },
    header: {
        marginBottom: 32,
        alignItems: 'center',
    },
    backButton: {
        marginBottom: 16,
    },
    backButtonText: {
        color: Colors.brand.gold,
        fontSize: 14,
        fontWeight: 'bold',
    },
    title: {
        fontSize: 32,
        fontWeight: '900',
        color: '#ffffff',
        letterSpacing: -1,
        textAlign: 'center',
    },
    form: {
        width: '100%',
        maxWidth: 500,
        backgroundColor: Colors.brand.purple,
        padding: 24,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: Colors.brand.gold,
        alignSelf: 'center',
    },
    label: {
        color: Colors.brand.gold,
        fontSize: 12,
        fontWeight: 'bold',
        marginBottom: 8,
        letterSpacing: 1,
        marginTop: 12, // More space between fields
    },
    input: {
        backgroundColor: 'rgba(0,0,0,0.3)',
        color: '#fff',
        padding: 16,
        borderRadius: 8,
        fontSize: 16,
        borderWidth: 1,
        borderColor: 'rgba(255,215,0,0.2)',
    },
    button: {
        backgroundColor: Colors.brand.gold,
        padding: 16,
        borderRadius: 8,
        alignItems: 'center',
        marginTop: 32,
    },
    buttonText: {
        fontWeight: 'bold',
        fontSize: 16,
        color: '#000',
    },
});
