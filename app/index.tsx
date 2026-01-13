import { useState } from 'react';
import { StyleSheet, Text, View, Pressable, Image, TextInput, Alert, ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../constants/Colors';
import { supabase } from '../lib/supabase';
import { ResponsiveContainer } from '../components/ResponsiveContainer';

import { useTheme } from '../context/ThemeContext';

export default function LoginScreen() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const { theme, colors } = useTheme();

    async function signInWithEmail() {
        setLoading(true);
        const { error } = await supabase.auth.signInWithPassword({
            email: email,
            password: password,
        });

        if (error) {
            Alert.alert('Erro no Login', error.message);
            setLoading(false);
        } else {
            // Success handles automatically by session listener or manual nav
            router.replace('/dashboard');
            setLoading(false);
        }
    }



    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            <ResponsiveContainer>
                <View style={styles.content}>
                    <Image
                        source={require('../assets/logo.png')}
                        style={styles.logo}
                        resizeMode="contain"
                    />

                    <Text style={[styles.title, { color: theme === 'dark' ? '#fff' : '#000' }]}>ROOL<Text style={styles.highlight}>PLAY</Text></Text>

                    <View style={styles.form}>
                        <Text style={styles.label}>E-MAIL</Text>
                        <TextInput
                            style={styles.input}
                            placeholder="seu@email.com"
                            placeholderTextColor="#666"
                            value={email}
                            onChangeText={setEmail}
                            autoCapitalize="none"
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

                        <Pressable
                            style={styles.button}
                            onPress={signInWithEmail}
                            disabled={loading}
                        >
                            {loading ? (
                                <ActivityIndicator color="#000" />
                            ) : (
                                <Text style={styles.buttonText}>ENTRAR</Text>
                            )}
                        </Pressable>

                        <Pressable
                            style={styles.linkButton}
                            onPress={() => router.push('/register')}
                            disabled={loading}
                        >
                            <Text style={styles.linkText}>CRIAR NOVA CONTA</Text>
                        </Pressable>
                    </View>
                </View>
            </ResponsiveContainer>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: Colors.brand.green,
    },
    content: {
        flex: 1,
        width: '100%',
        padding: 32,
        justifyContent: 'center',
        alignItems: 'center',
    },
    logo: {
        width: 120,
        height: 120,
        marginBottom: 16,
        borderRadius: 60,
        borderWidth: 2,
        borderColor: Colors.brand.gold,
    },
    title: {
        fontSize: 36,
        fontWeight: '900',
        color: '#ffffff',
        letterSpacing: -1,
        marginBottom: 48,
    },
    highlight: {
        color: Colors.brand.gold,
    },
    form: {
        width: '100%',
        maxWidth: 400,
        alignSelf: 'center',
        backgroundColor: Colors.brand.purple,
        padding: 24,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: Colors.brand.gold,
        shadowColor: Colors.brand.gold,
        shadowOpacity: 0.1,
        shadowRadius: 20,
    },
    label: {
        color: Colors.brand.gold,
        fontSize: 12,
        fontWeight: 'bold',
        marginBottom: 8,
        letterSpacing: 1,
    },
    input: {
        backgroundColor: 'rgba(0,0,0,0.3)',
        color: '#fff',
        padding: 16,
        borderRadius: 8,
        marginBottom: 24,
        fontSize: 16,
        borderWidth: 1,
        borderColor: 'rgba(255,215,0,0.2)',
    },
    button: {
        backgroundColor: Colors.brand.gold,
        padding: 16,
        borderRadius: 8,
        alignItems: 'center',
        marginTop: 8,
    },
    buttonText: {
        fontWeight: 'bold',
        fontSize: 16,
        color: '#000',
    },
    linkButton: {
        marginTop: 16,
        alignItems: 'center',
    },
    linkText: {
        color: '#aaa',
        fontSize: 12,
        fontWeight: 'bold',
    }
});
