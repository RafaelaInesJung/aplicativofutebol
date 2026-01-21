import { useState } from 'react';
import { StyleSheet, Text, View, Pressable, Image, TextInput, Alert, ActivityIndicator, ScrollView, Platform } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../constants/Colors';
import { supabase } from '../lib/supabase';
import { ResponsiveContainer } from '../components/ResponsiveContainer';
import { AppHeader } from '../components/AppHeader';
import { useTheme } from '../context/ThemeContext';

export default function RegisterScreen() {
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const { colors, theme } = useTheme();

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

        const { data: { session }, error } = await supabase.auth.signUp({
            email: email,
            password: password,
            options: {
                data: {
                    full_name: name,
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
            router.back();
        } else {

            router.replace('/dashboard');
        }
        setLoading(false);
    }

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={{ flex: 1 }}>
                <AppHeader
                    title="CRIAR CONTA"
                    showBack={true}
                />
                <ResponsiveContainer>
                    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={Platform.OS === 'web'}>
                        <View style={styles.form}>
                            <View style={styles.sectionHeader}>
                                <Text style={[styles.sectionTitle, { color: colors.text }]}>DADOS DO JOGADOR</Text>
                                <View style={styles.sectionDivider} />
                            </View>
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
                                    <Text style={[styles.buttonText, { color: '#000' }]}>FINALIZAR CADASTRO</Text>
                                )}
                            </Pressable>
                        </View>
                    </ScrollView>
                </ResponsiveContainer>
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    content: {
        padding: Platform.OS === 'web' ? 40 : 20,
        paddingTop: 32,
        maxWidth: 600,
        width: '100%',
        alignSelf: 'center',
    },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 24,
        gap: 16,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: '900',
        letterSpacing: 1,
    },
    sectionDivider: {
        flex: 1,
        height: 1,
        backgroundColor: '#ccc',
        opacity: 0.1,
    },
    form: {
        backgroundColor: Colors.brand.purple,
        padding: Platform.OS === 'web' ? 32 : 24,
        borderRadius: 24,
        borderWidth: 1.5,
        borderColor: 'rgba(255,215,0,0.15)',
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.4,
        shadowRadius: 20,
        elevation: 10,
    },
    label: {
        color: Colors.brand.gold,
        fontSize: 11,
        fontWeight: '900',
        marginBottom: 8,
        letterSpacing: 1.5,
        marginTop: 20,
    },
    input: {
        backgroundColor: 'rgba(0,0,0,0.25)',
        color: '#fff',
        padding: 16,
        borderRadius: 14,
        fontSize: 16,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.08)',
    },
    button: {
        backgroundColor: Colors.brand.gold,
        paddingVertical: 18,
        borderRadius: 16,
        alignItems: 'center',
        marginTop: 40,
        shadowColor: Colors.brand.gold,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 10,
        elevation: 6,
    },
    buttonText: {
        fontWeight: '900',
        fontSize: 16,
        color: '#000',
        letterSpacing: 1,
    },
});
